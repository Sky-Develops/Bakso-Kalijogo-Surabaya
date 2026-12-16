import { Order, OrderStatus, OrderType, PaymentMethod, PaymentStatus } from "@/types";
import { createClient } from "@/utils/supabase/client";
import { getSavedTrackingTokens, saveTrackingOrder } from "./tracking-tokens";
import { toUserMessage } from "./supabase-errors";

export { CUSTOMER_PHONE_KEY } from "./tracking-tokens";

export type CreateOrderItemInput = {
  menuItemId?: string;
  productId?: string;
  quantity: number;
  notes?: string;
};

export type CreateOrderInput = {
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string;
  deliveryArea?: string;
  notes?: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  qrToken?: string;
  tableId?: string;
  items: CreateOrderItemInput[];
};

export type UpdateOrderInput = {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  driverName?: string | null;
  driverPhone?: string | null;
  deliveryProofPath?: string | null;
  deletedAt?: string | null;
};

export type CreateOrderResult = {
  orderId: string;
  orderNumber: string;
  trackingToken: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  shippingFee: number;
  serviceFee: number;
  totalAmount: number;
  paymentReference?: string | null;
};

export type OrderDetailResult = {
  order: Order;
  payment?: {
    id: string;
    paymentMethod: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    referenceCode?: string | null;
    paidAt?: string | null;
  } | null;
  history?: Array<{
    id: string;
    status: OrderStatus;
    notes?: string | null;
    createdAt: string;
  }>;
};

export type QrSessionResult =
  | {
      valid: true;
      tableId: string;
      tableNumber: number;
      expiresAt: string;
    }
  | {
      valid: false;
      tableId?: null;
      tableNumber?: null;
      expiresAt?: null;
    };

/**
 * Creates an order via the secure `create_order` Supabase RPC function.
 * Prices, shipping fee, service fee, and stock are computed strictly on the server.
 */
export async function createOrder(payload: CreateOrderInput): Promise<{
  order: Order;
  result: CreateOrderResult;
}> {
  const supabase = createClient();

  const formattedItems = payload.items.map((item) => ({
    menu_item_id: item.menuItemId || item.productId || "",
    quantity: Math.min(Math.max(1, Math.floor(item.quantity)), 50),
    ...(item.notes ? { notes: item.notes.slice(0, 300) } : {}),
  }));

  const { data, error } = await supabase.rpc("create_order", {
    p_order_type: payload.orderType,
    p_customer_name: payload.customerName.trim().slice(0, 80),
    p_items: formattedItems,
    p_payment_method: payload.paymentMethod,
    p_customer_phone: payload.customerPhone?.trim() || null,
    p_delivery_address: payload.deliveryAddress?.trim() || null,
    p_delivery_area: payload.deliveryArea?.trim() || null,
    p_notes: payload.notes?.trim() || null,
    p_qr_token: payload.qrToken?.trim() || null,
    p_table_id: payload.tableId?.trim() || null,
  });

  if (error) {
    throw new Error(toUserMessage(error));
  }

  const res = data as unknown as {
    order_id: string;
    order_number: string;
    tracking_token: string;
    status?: OrderStatus;
    payment_status?: PaymentStatus;
    subtotal: number;
    shipping_fee: number;
    service_fee: number;
    total_amount: number;
    payment_reference?: string | null;
  };

  if (!res || !res.tracking_token) {
    throw new Error("Respons pesanan dari server tidak lengkap.");
  }

  const createdAt = new Date().toISOString();
  saveTrackingOrder({
    tracking_token: res.tracking_token,
    order_number: res.order_number,
    created_at: createdAt,
  });

  const status: OrderStatus = res.status ?? "PENDING";
  const paymentStatus: PaymentStatus = res.payment_status ?? "UNPAID";

  const orderResult: CreateOrderResult = {
    orderId: res.order_id,
    orderNumber: res.order_number,
    trackingToken: res.tracking_token,
    status,
    paymentStatus,
    subtotal: Number(res.subtotal || 0),
    shippingFee: Number(res.shipping_fee || 0),
    serviceFee: Number(res.service_fee || 0),
    totalAmount: Number(res.total_amount || 0),
    paymentReference: res.payment_reference,
  };

  const order: Order = {
    id: res.order_id,
    orderNumber: res.order_number,
    trackingToken: res.tracking_token,
    status,
    orderType: payload.orderType,
    paymentMethod: payload.paymentMethod,
    paymentStatus,
    totalAmount: orderResult.totalAmount,
    subtotal: orderResult.subtotal,
    shippingFee: orderResult.shippingFee,
    serviceFee: orderResult.serviceFee,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone || "",
    deliveryAddress: payload.deliveryAddress,
    deliveryArea: payload.deliveryArea,
    notes: payload.notes,
    items: [],
    createdAt,
  };

  return { order, result: orderResult };
}

/**
 * Fetches order status by tracking token using the secure `get_order_status` RPC.
 */
export async function fetchOrderByToken(token: string): Promise<OrderDetailResult | null> {
  if (!token) return null;
  const supabase = createClient();

  const { data, error } = await supabase.rpc("get_order_status", {
    p_tracking_token: token.trim(),
  });

  if (error || !data) {
    return null;
  }

  const raw = data as unknown as {
    order: {
      id: string;
      order_number: string;
      status: OrderStatus;
      order_type: OrderType;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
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
      payment_method: PaymentMethod;
      status: PaymentStatus;
      amount: number;
      reference_code?: string | null;
      paid_at?: string | null;
    } | null;
    history?: Array<{
      id: string;
      status: OrderStatus;
      notes?: string | null;
      created_at?: string;
      createdAt?: string;
    }>;
  };

  if (!raw.order) return null;

  const order: Order = {
    id: raw.order.id,
    orderNumber: raw.order.order_number,
    trackingToken: token.trim(),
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

  return {
    order,
    payment: raw.payment
      ? {
          id: raw.payment.id,
          paymentMethod: raw.payment.payment_method,
          status: raw.payment.status,
          amount: Number(raw.payment.amount || 0),
          referenceCode: raw.payment.reference_code,
          paidAt: raw.payment.paid_at,
        }
      : null,
    history: (raw.history || []).map((h) => ({
      id: h.id,
      status: h.status,
      notes: h.notes,
      createdAt: h.created_at || h.createdAt || "",
    })),
  };
}

/**
 * Compatibility wrapper for fetching order: accepts a tracking token or id.
 */
export async function fetchOrder(tokenOrId: string): Promise<{ order: Order }> {
  const result = await fetchOrderByToken(tokenOrId);
  if (result) {
    return { order: result.order };
  }

  const res = await fetch(`/api/orders/${tokenOrId}`, { cache: "no-store" });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Pesanan tidak ditemukan.");
  }
  return res.json();
}

/**
 * Fetches order list using tracking tokens stored in localStorage.
 */
export async function fetchOrdersByTokens(tokens: string[]): Promise<Order[]> {
  const cleanTokens = tokens.filter(Boolean).slice(0, 30);
  if (cleanTokens.length === 0) return [];

  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_orders_by_tokens", {
    p_tokens: cleanTokens,
  });

  if (error || !data) {
    return [];
  }

  const rawList = data as unknown as Array<{
    id: string;
    order_number: string;
    tracking_token: string;
    status: OrderStatus;
    order_type: OrderType;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    customer_name: string;
    subtotal: number;
    shipping_fee: number;
    service_fee: number;
    total_amount: number;
    created_at: string;
    items_count: number;
    first_item_name?: string | null;
  }>;

  return rawList.map((item) => ({
    id: item.id,
    orderNumber: item.order_number,
    trackingToken: item.tracking_token,
    status: item.status,
    orderType: item.order_type,
    paymentMethod: item.payment_method,
    paymentStatus: item.payment_status,
    totalAmount: Number(item.total_amount || 0),
    subtotal: Number(item.subtotal || 0),
    shippingFee: Number(item.shipping_fee || 0),
    serviceFee: Number(item.service_fee || 0),
    customerName: item.customer_name,
    customerPhone: "",
    items: item.first_item_name
      ? [
          {
            id: `${item.id}-item-1`,
            productName:
              item.items_count > 1
                ? `${item.first_item_name} (+${item.items_count - 1} item lainnya)`
                : item.first_item_name,
            quantity: item.items_count,
            price: Number(item.subtotal || 0),
          },
        ]
      : [],
    createdAt: item.created_at,
  }));
}

/**
 * Staff order fetching from /api/orders (or customer tokens if phone passed)
 */
export async function fetchOrders(
  phone?: string,
  options?: { includeDeleted?: boolean }
): Promise<{ orders: Order[] }> {
  if (phone) {
    const tokens = getSavedTrackingTokens();
    const orders = await fetchOrdersByTokens(tokens);
    return { orders };
  }

  const qs = options?.includeDeleted ? "?includeDeleted=1" : "";
  const response = await fetch(`/api/orders${qs}`, { cache: "no-store" });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Gagal memuat pesanan.");
  }
  return response.json();
}

/**
 * Updates order (used by staff)
 */
export async function updateOrder(
  id: string,
  payload: UpdateOrderInput
): Promise<{ order: Order }> {
  const response = await fetch(`/api/orders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Gagal memperbarui pesanan.");
  }
  return response.json();
}

/**
 * Cancels a customer's order using their tracking token.
 * Only succeeds if order status is PENDING and payment status is UNPAID.
 */
export async function cancelMyOrder(trackingToken: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc("cancel_my_order", {
    p_tracking_token: trackingToken.trim(),
  });

  if (error) {
    throw new Error(toUserMessage(error));
  }
}

/**
 * Validates a table QR token using `resolve_qr_session`.
 */
export async function resolveTableQr(token: string): Promise<QrSessionResult> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("resolve_qr_session", {
    p_token: token.trim(),
  });

  if (error || !data) {
    return { valid: false };
  }

  const res = data as unknown as
    | {
        valid: true;
        table_id: string;
        table_number: number;
        expires_at: string;
      }
    | {
        valid: false;
      };

  if (res.valid) {
    return {
      valid: true,
      tableId: res.table_id,
      tableNumber: res.table_number,
      expiresAt: res.expires_at,
    };
  }

  return { valid: false };
}
