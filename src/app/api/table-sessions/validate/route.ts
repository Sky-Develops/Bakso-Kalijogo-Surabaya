import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const token = (searchParams.get("token") || searchParams.get("session"))?.trim();

  if (!token) {
    return NextResponse.json(
      { valid: false, error: "QR token tidak disertakan." },
      { status: 400 }
    );
  }

  // Call the public RPC resolve_qr_session instead of querying qr_sessions directly
  const { data, error } = await supabase.rpc("resolve_qr_session", {
    p_token: token,
  });

  if (error) {
    return NextResponse.json(
      { valid: false, error: error.message },
      { status: 500 }
    );
  }

  const res = data as unknown as
    | {
        valid: true;
        table_id: string;
        table_number: number;
        expires_at: string;
      }
    | {
        valid: false;
      };

  if (!res || !res.valid) {
    return NextResponse.json(
      { valid: false, error: "QR kedaluwarsa, scan ulang." },
      { status: 410 }
    );
  }

  return NextResponse.json({
    valid: true,
    session: {
      tableId: res.table_id,
      tableNumber: res.table_number,
      token,
      expiresAt: res.expires_at,
    },
  });
}
