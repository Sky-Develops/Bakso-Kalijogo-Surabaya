import { NextResponse } from "next/server";
import { RawDiningTable } from "@/lib/table-mapper";
import {
  createQrForTable,
  loadMappedTableById,
  originFromRequest,
} from "@/lib/server/table-qr";
import { createClient } from "@/utils/supabase/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Login admin dibutuhkan untuk membuat QR meja." },
      { status: 401 }
    );
  }

  const { data: table, error: tableError } = await supabase
    .from("dining_tables")
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
    .eq("id", id)
    .single();

  if (tableError) {
    return NextResponse.json({ error: tableError.message }, { status: 404 });
  }

  try {
    const created = await createQrForTable(
      supabase,
      table as RawDiningTable,
      originFromRequest(request)
    );
    const mapped = await loadMappedTableById(
      supabase,
      created.table,
      created.session
    );

    return NextResponse.json({ table: mapped });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membuat QR meja." },
      { status: 500 }
    );
  }
}
