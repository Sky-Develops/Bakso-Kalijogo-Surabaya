import { NextResponse } from "next/server";
import { mapDiningTable, RawDiningTable, RawQrSession } from "@/lib/table-mapper";
import { MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function originFromRequest(request: Request) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (siteUrl) return siteUrl;

  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    return `${forwardedProto ?? url.protocol.replace(":", "")}://${forwardedHost}`;
  }

  return url.origin;
}

const QR_TTL_MS = 1000 * 60 * 60 * 24 * 365; // 365 hari

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "tables.manage"
  );

  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Login admin dibutuhkan untuk membuat QR meja." },
      { status: authStatus || 403 }
    );
  }

  const { data: table, error: tableError } = await supabase
    .from("dining_tables")
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
    .eq("id", id)
    .maybeSingle();

  if (tableError) {
    return NextResponse.json(
      { error: toUserMessage(tableError, profile.role) },
      { status: 500 }
    );
  }
  if (!table) {
    return NextResponse.json({ error: "Meja tidak ditemukan." }, { status: 404 });
  }

  await supabase
    .from("qr_sessions")
    .update({ is_active: false })
    .eq("table_id", id)
    .eq("is_active", true);

  const { data: session, error: sessionError } = await supabase
    .from("qr_sessions")
    .insert({
      table_id: id,
      table_number: table.number,
      is_active: true,
      expires_at: new Date(Date.now() + QR_TTL_MS).toISOString(),
    })
    .select("id,table_id,table_number,token,is_active,expires_at,created_at")
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json(
      { error: toUserMessage(sessionError, profile.role) },
      { status: sessionError.code === "42501" ? 403 : 500 }
    );
  }
  if (!session) {
    return NextResponse.json(
      { error: toUserMessage(new PermissionError(profile.role), profile.role) },
      { status: 403 }
    );
  }

  const qrCodeUrl = `${originFromRequest(request)}/table/${table.number}?session=${
    session.token
  }`;
  const { data: updatedTable, error: updateError } = await supabase
    .from("dining_tables")
    .update({ qr_code_url: qrCodeUrl })
    .eq("id", id)
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: toUserMessage(updateError, profile.role) },
      { status: updateError.code === "42501" ? 403 : 500 }
    );
  }
  if (!updatedTable) {
    return NextResponse.json(
      { error: toUserMessage(new PermissionError(profile.role), profile.role) },
      { status: 403 }
    );
  }

  return NextResponse.json({
    table: mapDiningTable(updatedTable as RawDiningTable, session as RawQrSession),
  });
}
