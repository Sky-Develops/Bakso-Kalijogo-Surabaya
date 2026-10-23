import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      error: "Fitur reservasi/booking tidak tersedia saat ini.",
    },
    { status: 410 }
  );
}
