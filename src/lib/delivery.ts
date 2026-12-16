import { createClient } from "@/utils/supabase/client";

export const RESTAURANT_WHATSAPP = "6281234567890";

export type DeliveryArea = {
  id: string;
  name: string;
  description: string | null;
  fee: number;
  eta: string | null;
  isActive: boolean;
  sortOrder: number;
};

export const FALLBACK_DELIVERY_AREAS: DeliveryArea[] = [
  {
    id: "0-3km",
    name: "Radius 0-3 km",
    description: "Area sekitar outlet",
    fee: 8000,
    eta: "25-35 menit",
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "3-6km",
    name: "Radius 3-6 km",
    description: "Area Surabaya terdekat",
    fee: 12000,
    eta: "35-50 menit",
    isActive: true,
    sortOrder: 2,
  },
];

type RawDeliveryArea = {
  id: string;
  name: string;
  description?: string | null;
  fee: number | string;
  eta?: string | null;
  is_active: boolean;
  sort_order?: number | null;
};

export async function fetchDeliveryAreas(): Promise<DeliveryArea[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("delivery_areas")
    .select("id, name, description, fee, eta, is_active, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw error;
  }

  return ((data ?? []) as RawDeliveryArea[]).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    fee: Number(row.fee) || 0,
    eta: row.eta ?? null,
    isActive: row.is_active,
    sortOrder: row.sort_order ?? 0,
  }));
}

export function normalizeWhatsAppNumber(phone?: string | null): string {
  const digits = (phone || RESTAURANT_WHATSAPP).replace(/\D/g, "");
  if (!digits) return RESTAURANT_WHATSAPP;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function toWhatsAppUrl(message: string, phone?: string | null): string {
  const normalized = normalizeWhatsAppNumber(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
