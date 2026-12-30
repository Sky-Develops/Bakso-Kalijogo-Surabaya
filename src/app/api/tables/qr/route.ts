import { NextResponse } from "next/server";
import { z } from "zod";
import { generateQrForTables, originFromRequest } from "@/lib/server/table-qr";
import { createClient } from "@/utils/supabase/server";

const bulkQrSchema = z.object({
  mode: z.enum(["missing", "all"]).default("missing"),
});

export async function POST(request: Request) {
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

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    rawBody = text ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = bulkQrSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Mode generate QR tidak valid." },
      { status: 400 }
    );
  }

  try {
    const result = await generateQrForTables(
      supabase,
      originFromRequest(request),
      parsed.data.mode
    );
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membuat QR meja." },
      { status: 500 }
    );
  }
}
