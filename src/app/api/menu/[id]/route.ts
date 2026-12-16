import { NextResponse } from "next/server";
import { z } from "zod";
import { mapProduct, RawMenuItem } from "@/lib/menu-mapper";
import { MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";
import type { Database } from "@/types/database";

const MENU_SELECT = `
  *,
  menu_categories (
    id,
    name,
    icon,
    sort_order
  )
`;

const menuItemUpdateSchema = z
  .object({
    categoryId: z.string().uuid("Kategori tidak valid.").optional(),
    name: z.string().trim().min(3, "Nama menu minimal 3 karakter.").optional(),
    description: z.string().optional(),
    price: z.number().int("Harga harus bilangan bulat.").min(0, "Harga tidak boleh negatif.").optional(),
    imageUrl: z.string().optional().or(z.literal("")),
    imageAlt: z.string().optional(),
    badge: z.enum(["Terlaris", "Baru"]).nullable().optional(),
    rating: z.number().min(0, "Rating minimal 0.").max(5, "Rating maksimal 5.").optional(),
    stockQuantity: z.number().int("Stok harus bilangan bulat.").min(0, "Stok tidak boleh negatif.").optional(),
    isAvailable: z.boolean().optional(),
    spiceLevel: z.string().optional(),
    toppings: z.array(z.string()).optional(),
    servingTime: z.string().optional(),
    recommendations: z.array(z.string()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "menu.edit"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const body = await request.json();
  const parsed = menuItemUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data menu tidak valid." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const updates: Database["public"]["Tables"]["menu_items"]["Update"] = {};

  if (payload.categoryId !== undefined) updates.category_id = payload.categoryId;
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.description !== undefined) updates.description = payload.description || null;
  if (payload.price !== undefined) updates.price = payload.price;
  if (payload.imageUrl !== undefined) updates.image_url = payload.imageUrl || null;
  if (payload.imageAlt !== undefined) updates.image_alt = payload.imageAlt || null;
  if (payload.badge !== undefined) updates.badge = payload.badge ?? null;
  if (payload.rating !== undefined) updates.rating = payload.rating;
  if (payload.stockQuantity !== undefined) updates.stock_quantity = payload.stockQuantity;
  if (payload.isAvailable !== undefined) {
    updates.is_available =
      payload.stockQuantity !== undefined
        ? payload.isAvailable && payload.stockQuantity > 0
        : payload.isAvailable;
  } else if (payload.stockQuantity !== undefined && payload.stockQuantity <= 0) {
    updates.is_available = false;
  }
  if (payload.spiceLevel !== undefined) updates.spice_level = payload.spiceLevel || null;
  if (payload.toppings !== undefined) updates.toppings = payload.toppings;
  if (payload.servingTime !== undefined) updates.serving_time = payload.servingTime || null;
  if (payload.recommendations !== undefined) updates.recommendations = payload.recommendations;

  const { data, error } = await supabase
    .from("menu_items")
    .update(updates)
    .eq("id", id)
    .select(MENU_SELECT)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toUserMessage(error, profile.role) },
      { status: error.code === "42501" ? 403 : 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: toUserMessage(new PermissionError(profile.role), profile.role) },
      { status: 403 }
    );
  }

  return NextResponse.json({ product: mapProduct(data as RawMenuItem) });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "menu.edit"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const { data, error } = await supabase
    .from("menu_items")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toUserMessage(error, profile.role) },
      { status: error.code === "42501" ? 403 : 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: toUserMessage(new PermissionError(profile.role), profile.role) },
      { status: 403 }
    );
  }

  return NextResponse.json({ ok: true });
}
