import type { Metadata } from "next";
import { KontakContent } from "@/components/customer-pages/kontak-content";

export const metadata: Metadata = {
  title: "Hubungi Kami | Bakso Kalijogo Surabaya",
  description:
    "Hubungi Bakso Kalijogo Surabaya lewat WhatsApp atau lihat lokasi outlet di Google Maps.",
};

export default function KontakPage() {
  return <KontakContent />;
}
