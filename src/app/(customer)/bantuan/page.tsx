import type { Metadata } from "next";
import { BantuanContent } from "@/components/customer-pages/bantuan-content";

export const metadata: Metadata = {
  title: "Bantuan & FAQ | Bakso Kalijogo Surabaya",
  description:
    "Panduan lengkap cara memesan, QR meja, pembayaran, pengiriman, dan pelacakan pesanan Bakso Kalijogo Surabaya.",
};

export default function BantuanPage() {
  return <BantuanContent />;
}
