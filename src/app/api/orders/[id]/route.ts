import { NextResponse } from "next/server";
import { z } from "zod";
import { mapOrder, RawOrder } from "@/lib/order-mapper";
import { createClient } from "@/utils/supabase/server";
import type { Database } from "@/types/database";

const ORDER_SELECT = `
  *,
  order_items (
    id,
    menu_item_id,
    product_name,
    product_image,
    quantity,
    price,
    notes,
    menu_items (
      image_url
    )
  )
`;

const updateOrderSchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "PREPARING", "DELIVERING", "DELIVERED", "CANCELLED"])
    .optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  driverName: z.string().nullable().optional(),
  driverPhone: z.string().nullable().optional(),
  cancel: z.boolean().optional(),
  trackingToken: z.string().optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If user is logged in staff
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    if (profile?.is_active) {
      const { data, error } = await supabase
        .from("orders")
        .select(ORDER_SELECT)
        .eq("id", id)
        .single();

      if (!error && data) {
        return NextResponse.json({ order: mapOrder(data as RawOrder) });
      }
    }
  }

  // If anon or token provided: resolve via get_order_status RPC
  const { data: rpcData, error: rpcError } = await supabase.rpc("get_order_status", {
    p_tracking_token: id,
  });

  if (rpcError || !rpcData) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  const raw = rpcData as unknown as {
    order: {
      id: string;
      order_number: string;
      status: string;
      order_type: string;
      payment_method: string;
      payment_status: string;
      customer_name: string;
      delivery_address?: string | null;
      delivery_area?: string | null;
      table_number?: string | null;
      notes?: string | null;
      subtotal: number;
      shipping_fee: number;
      service_fee: number;
      total_amount: number;
      driver_name?: string | null;
      driver_phone?: string | null;
      created_at: string;
    };
    items: Array<{
      id: string;
      menu_item_id: string;
      product_name: string;
      product_image?: string | null;
      quantity: number;
      price: number;
      notes?: string | null;
    }>;
    payment?: {
      id: string;
      payment_method: string;
      status: string;
      amount: number;
      reference_code?: string | null;
      paid_at?: string | null;
    } | null;
  };

  if (!raw.order) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  const formattedOrder = {
    id: raw.order.id,
    orderNumber: raw.order.order_number,
    trackingToken: id,
    status: raw.order.status,
    orderType: raw.order.order_type,
    paymentMethod: raw.payment?.payment_method ?? raw.order.payment_method,
    paymentStatus: raw.payment?.status ?? raw.order.payment_status,
    totalAmount: Number(raw.order.total_amount || 0),
    subtotal: Number(raw.order.subtotal || 0),
    shippingFee: Number(raw.order.shipping_fee || 0),
    serviceFee: Number(raw.order.service_fee || 0),
    customerName: raw.order.customer_name,
    customerPhone: "",
    deliveryAddress: raw.order.delivery_address ?? undefined,
    deliveryArea: raw.order.delivery_area ?? undefined,
    driverName: raw.order.driver_name ?? undefined,
    driverPhone: raw.order.driver_phone ?? undefined,
    tableNumber: raw.order.table_number ?? undefined,
    notes: raw.order.notes ?? undefined,
    items: (raw.items || []).map((it) => ({
      id: it.id,
      productId: it.menu_item_id,
      productName: it.product_name,
      productImage: it.product_image,
      quantity: it.quantity,
      price: Number(it.price || 0),
      notes: it.notes ?? undefined,
    })),
    createdAt: raw.order.created_at,
  };

  return NextResponse.json({ order: formattedOrder });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await request.json();
  const parsed = updateOrderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Update pesanan tidak valid." },
      { status: 400 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Jalur 1: Pembatalan oleh pelanggan via cancel_my_order RPC
  if (parsed.data.cancel || (!user && parsed.data.status === "CANCELLED")) {
    const token = parsed.data.trackingToken || id;
    const { error: cancelError } = await supabase.rpc("cancel_my_order", {
      p_tracking_token: token,
    });

    if (cancelError) {
      return NextResponse.json({ error: cancelError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Pesanan berhasil dibatalkan." });
  }

  // Jalur 2: Update oleh staf (wajib login & profile aktif)
  if (!user) {
    return NextResponse.json(
      { error: "Login staf dibutuhkan untuk aksi ini." },
      { status: 401 }
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return NextResponse.json(
      { error: "Akun belum diaktifkan oleh admin." },
      { status: 403 }
    );
  }

  const userRole = profile.role;

  // Role matrix checking:
  // DAPUR: Hanya boleh ubah status ke PREPARING, DELIVERING, DELIVERED. Tidak boleh sentuh payment atau cancel.
  if (userRole === "DAPUR") {
    if (parsed.data.paymentStatus) {
      return NextResponse.json(
        { error: "Dapur tidak memiliki hak akses untuk mengubah pembayaran." },
        { status: 403 }
      );
    }
    if (parsed.data.status && !["PREPARING", "DELIVERING", "DELIVERED"].includes(parsed.data.status)) {
      return NextResponse.json(
        { error: "Dapur hanya dapat mengubah status ke PREPARING, DELIVERING, atau DELIVERED." },
        { status: 403 }
      );
    }
  }

  // Pembayaran hanya boleh diubah oleh KASIR, ADMIN, atau OWNER
  if (parsed.data.paymentStatus && !["KASIR", "ADMIN", "OWNER"].includes(userRole)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki hak akses untuk mengubah status pembayaran." },
      { status: 403 }
    );
  }

  const updates: Database["public"]["Tables"]["orders"]["Update"] = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.paymentStatus) updates.payment_status = parsed.data.paymentStatus;
  if ("driverName" in parsed.data) updates.driver_name = parsed.data.driverName ?? null;
  if ("driverPhone" in parsed.data) updates.driver_phone = parsed.data.driverPhone ?? null;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Tidak ada data yang diperbarui." }, { status: 400 });
  }

  const { error: updateError } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", id);

  if (updateError) {
    return NextResponse.json(
      { error: updateError.code === "42501" ? "Anda tidak punya akses untuk aksi ini." : updateError.message },
      { status: 500 }
    );
  }

  // Sinkronisasi status payment jika diubah
  if (parsed.data.paymentStatus) {
    const { error: payError } = await supabase
      .from("payments")
      .update({
        status: parsed.data.paymentStatus,
        paid_at: parsed.data.paymentStatus === "PAID" ? new Date().toISOString() : null,
      })
      .eq("order_id", id);

    if (payError) {
      return NextResponse.json(
        { error: `Gagal memperbarui tabel pembayaran: ${payError.message}` },
        { status: 500 }
      );
    }
  }

  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order: mapOrder(data as RawOrder) });
}
