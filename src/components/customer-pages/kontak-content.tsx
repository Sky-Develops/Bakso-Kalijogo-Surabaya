"use client";

import { useEffect } from "react";
import { ExternalLink, Loader2, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSettingsStore } from "@/store/settings-store";
import { normalizeWhatsAppNumber, toWhatsAppUrl } from "@/lib/delivery";
import { CustomerSubpageShell } from "@/components/customer-info-shell";

export function KontakContent() {
  const { settings, isLoading, error, loadSettings } = useSettingsStore();

  useEffect(() => {
    if (!settings) void loadSettings();
  }, [loadSettings, settings]);

  const restaurantName = settings?.restaurantName || "Bakso Kalijogo";
  const rawPhone = settings?.whatsappNumber || "";
  const address = settings?.address || "";
  const locationUrl = settings?.websiteConfig?.locationUrl?.trim();

  const mapsHref =
    locationUrl ||
    (address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : "");

  const whatsappHref = rawPhone
    ? toWhatsAppUrl(`Halo ${restaurantName}, saya ingin bertanya mengenai pesanan.`, rawPhone)
    : "";

  return (
    <CustomerSubpageShell
      title="Hubungi Kami"
      subtitle={`Kontak & lokasi ${restaurantName}`}
    >
      {isLoading && !settings ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Gagal memuat sebagian data ({error})
            </div>
          )}

          <section className="rounded-2xl border border-neutral-100 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#2D5016] dark:bg-emerald-900/30 dark:text-emerald-400">
                <Phone className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  WhatsApp Outlet
                </h2>
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                  {rawPhone
                    ? `+${normalizeWhatsAppNumber(rawPhone)}`
                    : "Nomor WhatsApp belum diatur"}
                </p>
              </div>
            </div>

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#2D5016]/90"
              >
                <MessageCircle className="h-4 w-4" />
                Chat WhatsApp
              </a>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-100 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  Alamat Outlet
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                  {address || "Alamat outlet belum diatur oleh admin."}
                </p>
              </div>
            </div>

            {mapsHref && (
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-bold text-neutral-800 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                <ExternalLink className="h-4 w-4" />
                Buka di Maps
              </a>
            )}
          </section>
        </div>
      )}
    </CustomerSubpageShell>
  );
}
