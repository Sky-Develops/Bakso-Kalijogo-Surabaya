import { NextResponse } from "next/server";
import { z } from "zod";
import { mapDiningTable, RawDiningTable } from "@/lib/table-mapper";
import { ALL_ADMIN_ROLES, can, MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";
import type { Database } from "@/types/database";

const tableUpdateSchema = z.object({
  number: z.number().int().positive().optional(),
  capacity: z.number().int().positive().optional(),
  status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED"]).optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    ALL_ADMIN_ROLES,
    "tables.status"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Login staf dibutuhkan untuk mengubah meja." },
      { status: authStatus || 403 }
    );
  }

  const body = await request.json();
  const parsed = tableUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data meja tidak valid." },
      { status: 400 }
    );
  }

  const isManager = can(profile.role, "tables.manage");
  if (!isManager && (parsed.data.number !== undefined || parsed.data.capacity !== undefined)) {
    return NextResponse.json(
      { error: `Kamu tidak punya izin mengubah detail meja (role: ${profile.role}).` },
      { status: 403 }
    );
  }

  const updates: Database["public"]["Tables"]["dining_tables"]["Update"] = {};
  if (parsed.data.number !== undefined) updates.number = parsed.data.number;
  if (parsed.data.capacity !== undefined) updates.capacity = parsed.data.capacity;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Tidak ada data yang diperbarui." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("dining_tables")
    .update(updates)
    .eq("id", id)
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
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

  return NextResponse.json({ table: mapDiningTable(data as RawDiningTable) });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "tables.manage"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Login admin dibutuhkan untuk menghapus meja." },
      { status: authStatus || 403 }
    );
  }

  const { data, error } = await supabase
    .from("dining_tables")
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
