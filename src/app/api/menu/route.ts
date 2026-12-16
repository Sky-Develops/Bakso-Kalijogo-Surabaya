import { NextResponse } from "next/server";
import { z } from "zod";
import { mapCategory, mapProduct, RawMenuCategory, RawMenuItem } from "@/lib/menu-mapper";
import { createClient } from "@/utils/supabase/server";
import { MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";

const MENU_SELECT = `
  *,
  menu_categories (
    id,
    name,
    icon,
    sort_order
  )
`;

const menuItemSchema = z.object({
  categoryId: z.string().uuid("Kategori tidak valid."),
  name: z.string().trim().min(3, "Nama menu minimal 3 karakter."),
  description: z.string().optional(),
  price: z.number().int("Harga harus berupa bilangan bulat.").min(0, "Harga tidak boleh negatif."),
  imageUrl: z.string().optional().or(z.literal("")),
  imageAlt: z.string().optional(),
  badge: z.enum(["Terlaris", "Baru"]).nullable().optional(),
  rating: z.number().min(0, "Rating minimal 0.").max(5, "Rating maksimal 5.").optional(),
  stockQuantity: z.number().int("Stok harus bilangan bulat.").min(0, "Stok tidak boleh negatif.").optional(),
  isAvailable: z.boolean(),
  spiceLevel: z.string().optional(),
  toppings: z.array(z.string()).optional(),
  servingTime: z.string().optional(),
  recommendations: z.array(z.string()).optional(),
});

export async function GET() {
  const supabase = await createClient();

  const [categoryResult, productResult] = await Promise.all([
    supabase
      .from("menu_categories")
      .select("id,name,icon,sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select(MENU_SELECT)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (categoryResult.error) {
    return NextResponse.json(
      { error: toUserMessage(categoryResult.error) },
      { status: 500 }
    );
  }

  if (productResult.error) {
    return NextResponse.json(
      { error: toUserMessage(productResult.error) },
      { status: 500 }
    );
  }

  const categories = ((categoryResult.data ?? []) as RawMenuCategory[]).map(mapCategory);
  const activeCategoryIds = new Set(categories.map((category) => category.id));
  const products = ((productResult.data ?? []) as RawMenuItem[])
    .filter((product) => activeCategoryIds.has(product.category_id))
    .map(mapProduct);

  return NextResponse.json({ categories, products });
}

export async function POST(request: Request) {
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
  const parsed = menuItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data menu tidak valid." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const stockQuantity = payload.stockQuantity ?? 20;
  const { data, error } = await supabase
    .from("menu_items")
    .insert({
      category_id: payload.categoryId,
      name: payload.name,
      description: payload.description || null,
      price: payload.price,
      image_url: payload.imageUrl || null,
      image_alt: payload.imageAlt || null,
      badge: payload.badge ?? null,
      rating: payload.rating ?? 4.8,
      stock_quantity: stockQuantity,
      is_available: payload.isAvailable && stockQuantity > 0,
      spice_level: payload.spiceLevel || null,
      toppings: payload.toppings ?? null,
      serving_time: payload.servingTime || null,
      recommendations: payload.recommendations ?? null,
    })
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

  return NextResponse.json({ product: mapProduct(data as RawMenuItem) }, { status: 201 });
}
