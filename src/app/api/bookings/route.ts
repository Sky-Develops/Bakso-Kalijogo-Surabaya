import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "Fitur reservasi/booking tidak tersedia saat ini karena database tidak memiliki skema pemesanan meja terjadwal.",
    },
    { status: 410 }
  );
}

export async function GET() {
  return NextResponse.json(
    {
      error: "Fitur reservasi/booking tidak tersedia saat ini.",
    },
    { status: 410 }
  );
}
