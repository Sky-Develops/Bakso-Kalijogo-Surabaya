import { NextResponse } from "next/server";
import { z } from "zod";
import { mapOrder, RawOrder } from "@/lib/order-mapper";
import { createClient } from "@/utils/supabase/server";
import { ALL_ADMIN_ROLES, can, requireAdminRole } from "@/lib/admin-auth";
import { toUserMessage } from "@/lib/supabase-errors";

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

const createOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(80),
  customerPhone: z.string().optional(),
  deliveryAddress: z.string().optional(),
  deliveryArea: z.string().optional(),
  tableNumber: z.string().optional(),
  notes: z.string().optional(),
  orderType: z.enum(["ONLINE", "TAKEAWAY", "DINE_IN"]),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER_BANK"]),
  qrToken: z.string().optional(),
  tableId: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productName: z.string().optional(),
        productImage: z.string().nullable().optional(),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().optional(),
      })
    )
    .min(1)
    .max(30),
});

export async function GET(request: Request) {
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    ALL_ADMIN_ROLES,
    "orders"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Login staf dibutuhkan untuk melihat pesanan." },
      { status: authStatus || 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const wantArchived =
    searchParams.get("includeDeleted") === "1" && can(profile.role, "orders.delete");

  let query = supabase
    .from("orders")
    .select(ORDER_SELECT)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!wantArchived) {
    query = query.is("deleted_at", null);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: toUserMessage(error, profile.role) },
      { status: error.code === "42501" ? 403 : 500 }
    );
  }

  return NextResponse.json({
    orders: ((data ?? []) as RawOrder[]).map(mapOrder),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const body = await request.json();
  const parsed = createOrderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pesanan tidak valid." },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  const items = payload.items.map((it) => ({
    menu_item_id: it.productId,
    quantity: it.quantity,
    ...(it.notes ? { notes: it.notes.slice(0, 300) } : {}),
  }));

  const { data, error } = await supabase.rpc("create_order", {
    p_order_type: payload.orderType,
    p_customer_name: payload.customerName.slice(0, 80),
    p_items: items,
    p_payment_method: payload.paymentMethod,
    p_customer_phone: payload.customerPhone || null,
    p_delivery_address: payload.deliveryAddress || null,
    p_delivery_area: payload.deliveryArea || null,
    p_notes: payload.notes ? payload.notes.slice(0, 300) : null,
    p_qr_token: payload.qrToken || null,
    p_table_id: payload.tableId || null,
  });

  if (error) {
    return NextResponse.json({ error: toUserMessage(error) }, { status: 400 });
  }

  const res = data as unknown as {
    order_id: string;
    order_number: string;
    tracking_token: string;
    status: string;
    payment_status: string;
    subtotal: number;
    shipping_fee: number;
    service_fee: number;
    total_amount: number;
    payment_reference?: string | null;
  };

  return NextResponse.json(
    {
      order: {
        id: res.order_id,
        orderNumber: res.order_number,
        trackingToken: res.tracking_token,
        status: res.status,
        paymentStatus: res.payment_status,
        orderType: payload.orderType,
        paymentMethod: payload.paymentMethod,
        totalAmount: res.total_amount,
        subtotal: res.subtotal,
        shippingFee: res.shipping_fee,
        serviceFee: res.service_fee,
        customerName: payload.customerName,
        createdAt: new Date().toISOString(),
      },
      trackingToken: res.tracking_token,
    },
    { status: 201 }
  );
}
