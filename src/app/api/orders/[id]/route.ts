import { NextResponse } from "next/server";
import { z } from "zod";
import { mapOrder, RawOrder } from "@/lib/order-mapper";
import { createClient } from "@/utils/supabase/server";
import { ALL_ADMIN_ROLES, can, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";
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
  deliveryProofPath: z.string().nullable().optional(),
  deletedAt: z.string().nullable().optional(),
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

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.is_active) {
      const { data, error } = await supabase
        .from("orders")
        .select(ORDER_SELECT)
        .eq("id", id)
        .maybeSingle();

      if (!error && data) {
        return NextResponse.json({ order: mapOrder(data as RawOrder) });
      }
    }
  }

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
      return NextResponse.json({ error: toUserMessage(cancelError) }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Pesanan berhasil dibatalkan." });
  }

  // Jalur 2: Update oleh staf (wajib login & profile aktif)
  const { profile, error: authError, status: authStatus } = await requireAdminRole(
    ALL_ADMIN_ROLES,
    "orders"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Login staf dibutuhkan untuk aksi ini." },
      { status: authStatus || 403 }
    );
  }

  const userRole = profile.role;

  // DAPUR: hanya boleh ubah status ke PREPARING, DELIVERING, DELIVERED
  if (userRole === "DAPUR") {
    if (
      parsed.data.paymentStatus ||
      "driverName" in parsed.data ||
      "driverPhone" in parsed.data ||
      "deletedAt" in parsed.data ||
      "deliveryProofPath" in parsed.data
    ) {
      return NextResponse.json(
        { error: `Kamu tidak punya izin untuk aksi ini (role: ${userRole}).` },
        { status: 403 }
      );
    }
    if (
      parsed.data.status &&
      !["PREPARING", "DELIVERING", "DELIVERED"].includes(parsed.data.status)
    ) {
      return NextResponse.json(
        {
          error:
            "Dapur hanya dapat mengubah status ke PREPARING, DELIVERING, atau DELIVERED.",
        },
        { status: 403 }
      );
    }
  }

  if (parsed.data.paymentStatus && !can(userRole, "orders.edit_payment")) {
    return NextResponse.json(
      { error: `Kamu tidak punya izin untuk aksi ini (role: ${userRole}).` },
      { status: 403 }
    );
  }

  if ("deliveryProofPath" in parsed.data && !can(userRole, "orders.delivery_proof")) {
    return NextResponse.json(
      { error: `Kamu tidak punya izin untuk aksi ini (role: ${userRole}).` },
      { status: 403 }
    );
  }

  if ("deletedAt" in parsed.data) {
    if (!can(userRole, "orders.delete")) {
      return NextResponse.json(
        { error: `Kamu tidak punya izin untuk aksi ini (role: ${userRole}).` },
        { status: 403 }
      );
    }

    if (parsed.data.deletedAt !== null) {
      const { data: existingOrder, error: existingErr } = await supabase
        .from("orders")
        .select("id, status, payment_status")
        .eq("id", id)
        .maybeSingle();

      if (existingErr) {
        return NextResponse.json(
          { error: toUserMessage(existingErr, userRole) },
          { status: 500 }
        );
      }
      if (!existingOrder) {
        return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
      }
      if (!["CANCELLED", "DELIVERED"].includes(existingOrder.status)) {
        return NextResponse.json(
          {
            error:
              "Hanya pesanan berstatus Selesai atau Dibatalkan yang dapat dihapus.",
          },
          { status: 400 }
        );
      }
      if (existingOrder.payment_status === "PAID" && userRole !== "OWNER") {
        return NextResponse.json(
          {
            error: `Pesanan sudah dibayar hanya dapat dihapus oleh OWNER (role: ${userRole}).`,
          },
          { status: 403 }
        );
      }
    }
  }

  const updates: Database["public"]["Tables"]["orders"]["Update"] = {};
  if (parsed.data.status) {
    updates.status = parsed.data.status;
    if (parsed.data.status === "DELIVERED") {
      updates.delivered_at = new Date().toISOString();
      updates.delivered_by = profile.id;
    }
  }
  if (parsed.data.paymentStatus) updates.payment_status = parsed.data.paymentStatus;
  if ("driverName" in parsed.data) updates.driver_name = parsed.data.driverName ?? null;
  if ("driverPhone" in parsed.data) updates.driver_phone = parsed.data.driverPhone ?? null;
  if ("deliveryProofPath" in parsed.data) {
    updates.delivery_proof_path = parsed.data.deliveryProofPath ?? null;
  }
  if ("deletedAt" in parsed.data) {
    updates.deleted_at = parsed.data.deletedAt ?? null;
    updates.deleted_by = parsed.data.deletedAt ? profile.id : null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Tidak ada data yang diperbarui." }, { status: 400 });
  }

  const { data: updatedOrder, error: updateError } = await supabase
    .from("orders")
    .update(updates)
    .eq("id", id)
    .select(ORDER_SELECT)
    .maybeSingle();

  if (updateError) {
    const statusCode =
      updateError.code === "42501"
        ? 403
        : updateError.code === "P0001"
        ? 400
        : 500;
    return NextResponse.json(
      { error: toUserMessage(updateError, userRole) },
      { status: statusCode }
    );
  }

  if (!updatedOrder) {
    return NextResponse.json(
      { error: toUserMessage(new PermissionError(userRole), userRole) },
      { status: 403 }
    );
  }

  if (parsed.data.paymentStatus) {
    const { data: updatedPayment, error: payError } = await supabase
      .from("payments")
      .update({
        status: parsed.data.paymentStatus,
        paid_at:
          parsed.data.paymentStatus === "PAID" ? new Date().toISOString() : null,
      })
      .eq("order_id", id)
      .select("id")
      .maybeSingle();

    if (payError) {
      return NextResponse.json(
        { error: toUserMessage(payError, userRole) },
        { status: payError.code === "42501" ? 403 : 500 }
      );
    }
    if (!updatedPayment) {
      // Non-fatal if payment row was not initialized yet, but log-safe
    }
  }

  return NextResponse.json({ order: mapOrder(updatedOrder as RawOrder) });
}
