import { StoreSettings } from "@/types";
import { createClient } from "@/utils/supabase/client";
import { PermissionError, toUserMessage } from "./supabase-errors";
import type { Json } from "@/types/database";

type StoreSettingsRow = {
  id: number;
  restaurant_name: string;
  whatsapp_number: string;
  address: string;
  service_fee: number | string;
  delivery_fee_default: number | string;
  print_template: Json;
  website_config: Json;
  payment_config?: Json | null;
  created_at?: string;
  updated_at?: string;
};

const DEFAULT_WEBSITE_CONFIG: StoreSettings["websiteConfig"] = {
  logoUrl: "",
  bannerUrl: "",
  isOpen: true,
  announcement: "",
  about: "Bakso Kalijogo berdiri sejak 1995 di Surabaya. Kami memakai daging sapi pilihan dan kuah kaldu yang dimasak perlahan untuk rasa yang konsisten.",
  locationUrl: "",
};

const DEFAULT_PAYMENT_CONFIG: StoreSettings["paymentConfig"] = {
  cashEnabled: true,
  transferEnabled: true,
  qrisEnabled: true,
  bankName: "BCA",
  bankAccountNumber: "",
  bankAccountHolder: "Bakso Kalijogo",
  qrisImageUrl: "",
};

function mapToStoreSettings(row: StoreSettingsRow): StoreSettings {
  return {
    id: row.id,
    restaurantName: row.restaurant_name,
    whatsappNumber: row.whatsapp_number,
    address: row.address,
    serviceFee: Number(row.service_fee),
    deliveryFeeDefault: Number(row.delivery_fee_default),
    printTemplate: {
      ...DEFAULT_PRINT_TEMPLATE,
      ...((row.print_template as Partial<StoreSettings["printTemplate"]> | null) ?? {}),
    },
    websiteConfig: {
      ...DEFAULT_WEBSITE_CONFIG,
      ...((row.website_config as Partial<StoreSettings["websiteConfig"]> | null) ?? {}),
    },
    paymentConfig: {
      ...DEFAULT_PAYMENT_CONFIG,
      ...((row.payment_config as Partial<StoreSettings["paymentConfig"]> | null) ?? {}),
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const DEFAULT_PRINT_TEMPLATE: StoreSettings["printTemplate"] = {
  header: "BAKSO KALIJOGO\nJl. Kalijogo No.12, Surabaya\nWA: 0812-3456-7890",
  subHeader: "=== STRUK PEMBELIAN ===",
  showLogo: true,
  showOrderNumber: true,
  showDate: true,
  showCashier: true,
  showCustomer: true,
  showTableNumber: true,
  showItemNotes: true,
  showSubtotal: true,
  showServiceFee: true,
  showShippingFee: true,
  dividerChar: "-",
  footer: "Terima kasih sudah berkunjung!\nSampai jumpa kembali :)",
  paperSize: "58mm",
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 1,
  restaurantName: "Bakso Kalijogo",
  whatsappNumber: "081234567890",
  address: "Jl. Kalijogo No. 12, Surabaya",
  serviceFee: 1000,
  deliveryFeeDefault: 10000,
  printTemplate: DEFAULT_PRINT_TEMPLATE,
  websiteConfig: DEFAULT_WEBSITE_CONFIG,
  paymentConfig: DEFAULT_PAYMENT_CONFIG,
};

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("store_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn("fetchStoreSettings warning:", error.message);
    return DEFAULT_STORE_SETTINGS;
  }

  if (!data) {
    return DEFAULT_STORE_SETTINGS;
  }

  return mapToStoreSettings(data);
}

export async function updateStoreSettings(
  payload: Partial<StoreSettings>
): Promise<StoreSettings> {
  const supabase = createClient();

  const updateData: {
    id: number;
    updated_at: string;
    restaurant_name?: string;
    whatsapp_number?: string;
    address?: string;
    service_fee?: number;
    delivery_fee_default?: number;
    print_template?: Json;
    website_config?: Json;
    payment_config?: Json;
  } = {
    id: payload.id ?? 1,
    updated_at: new Date().toISOString(),
  };
  if (payload.restaurantName !== undefined) updateData.restaurant_name = payload.restaurantName;
  if (payload.whatsappNumber !== undefined) updateData.whatsapp_number = payload.whatsappNumber;
  if (payload.address !== undefined) updateData.address = payload.address;
  if (payload.serviceFee !== undefined) updateData.service_fee = payload.serviceFee;
  if (payload.deliveryFeeDefault !== undefined)
    updateData.delivery_fee_default = payload.deliveryFeeDefault;
  if (payload.printTemplate !== undefined)
    updateData.print_template = payload.printTemplate as unknown as Json;
  if (payload.websiteConfig !== undefined)
    updateData.website_config = payload.websiteConfig as unknown as Json;
  if (payload.paymentConfig !== undefined)
    updateData.payment_config = payload.paymentConfig as unknown as Json;

  const { data, error } = await supabase
    .from("store_settings")
    .update(updateData)
    .eq("id", updateData.id)
    .select()
    .maybeSingle();

  if (error) {
    throw new Error(toUserMessage(error));
  }

  if (!data) {
    throw new PermissionError(null, "Data tidak ditemukan atau kamu tidak punya izin mengubahnya.");
  }

  return mapToStoreSettings(data as StoreSettingsRow);
}
