import { NextResponse } from "next/server";
import { z } from "zod";
import { mapDiningTable, RawDiningTable } from "@/lib/table-mapper";
import {
  createQrForTable,
  loadMappedTables,
  originFromRequest,
} from "@/lib/server/table-qr";
import { createClient } from "@/utils/supabase/server";

const tableSchema = z.object({
  number: z.number().int().positive(),
  capacity: z.number().int().positive(),
  status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED"]),
});

export async function GET() {
  const supabase = await createClient();

  try {
    const tables = await loadMappedTables(supabase);
    return NextResponse.json({ tables });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memuat data meja." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Login admin dibutuhkan untuk menambah meja." },
      { status: 401 }
    );
  }

  const body = await request.json();
  const parsed = tableSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data meja tidak valid." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const { data, error } = await supabase
    .from("dining_tables")
    .insert({
      number: payload.number,
      capacity: payload.capacity,
      status: payload.status,
    })
    .select("id,number,capacity,status,qr_code_url,created_at,updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  try {
    const created = await createQrForTable(
      supabase,
      data as RawDiningTable,
      originFromRequest(request)
    );

    return NextResponse.json(
      {
        table: mapDiningTable(created.table, created.session, null),
      },
      { status: 201 }
    );
  } catch (qrError) {
    return NextResponse.json(
      {
        error:
          qrError instanceof Error ? qrError.message : "Meja dibuat, tetapi gagal membuat QR.",
      },
      { status: 500 }
    );
  }
}
