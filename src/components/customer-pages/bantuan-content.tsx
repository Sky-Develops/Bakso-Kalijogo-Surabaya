"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { FAQ_ITEMS } from "@/content/faq";
import { useSettingsStore } from "@/store/settings-store";
import { toWhatsAppUrl } from "@/lib/delivery";
import { CustomerSubpageShell } from "@/components/customer-info-shell";
import { cn } from "@/lib/utils";

export function BantuanContent() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);
  const { settings, loadSettings } = useSettingsStore();

  useEffect(() => {
    if (!settings) void loadSettings();
  }, [loadSettings, settings]);

  const whatsappHref = toWhatsAppUrl(
    `Halo ${settings?.restaurantName || "Bakso Kalijogo"}, saya butuh bantuan terkait pemesanan.`,
    settings?.whatsappNumber
  );

  return (
    <CustomerSubpageShell
      title="Bantuan & FAQ"
      subtitle="Pertanyaan yang sering ditanyakan"
    >
      <div className="space-y-4">
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                >
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 flex-shrink-0 text-neutral-400 transition-transform duration-200",
                      isOpen && "rotate-180 text-[#2D5016]"
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <section className="rounded-2xl border border-[#2D5016]/20 bg-[#2D5016]/5 p-5 text-center dark:bg-[#2D5016]/15">
          <p className="text-sm font-bold text-neutral-900 dark:text-white">
            Masih butuh bantuan?
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Tim kami siap membantu lewat WhatsApp selama jam operasional.
          </p>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#2D5016]/90"
          >
            <MessageCircle className="h-4 w-4" />
            Chat WhatsApp
          </a>
        </section>
      </div>
    </CustomerSubpageShell>
  );
}
