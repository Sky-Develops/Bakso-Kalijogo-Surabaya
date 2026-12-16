import type { Metadata } from "next";
import { TentangContent } from "@/components/customer-pages/tentang-content";

export const metadata: Metadata = {
  title: "Tentang Aplikasi | Bakso Kalijogo Surabaya",
  description:
    "Mengenal Bakso Kalijogo Surabaya sejak 1995 dan informasi versi aplikasi pemesanan.",
};

export default function TentangPage() {
  return <TentangContent />;
}
