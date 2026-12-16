import { NextResponse } from "next/server";
import { z } from "zod";
import { mapCategory, RawMenuCategory } from "@/lib/menu-mapper";
import { createClient } from "@/utils/supabase/server";
import { MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter."),
  icon: z.string().optional(),
  sortOrder: z.number().int().min(0),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("menu_categories")
    .select("id,name,icon,sort_order,is_active")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: toUserMessage(error) }, { status: 500 });
  }

  return NextResponse.json({
    categories: ((data ?? []) as RawMenuCategory[]).map(mapCategory),
  });
}

export async function POST(request: Request) {
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "categories.edit"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const body = await request.json();
  const parsed = categorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const { data, error } = await supabase
    .from("menu_categories")
    .insert({
      name: payload.name,
      icon: payload.icon || null,
      sort_order: payload.sortOrder,
      is_active: payload.isActive ?? true,
    })
    .select("id,name,icon,sort_order,is_active")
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

  return NextResponse.json({ category: mapCategory(data as RawMenuCategory) }, { status: 201 });
}
