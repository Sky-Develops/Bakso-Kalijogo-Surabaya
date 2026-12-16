"use client";

import { useEffect } from "react";
import { Info, Loader2, Store } from "lucide-react";
import { useSettingsStore } from "@/store/settings-store";
import { CustomerSubpageShell } from "@/components/customer-info-shell";
import pkg from "../../../package.json";

export function TentangContent() {
  const { settings, isLoading, error, loadSettings } = useSettingsStore();

  useEffect(() => {
    if (!settings) void loadSettings();
  }, [loadSettings, settings]);

  const restaurantName = settings?.restaurantName || "Bakso Kalijogo";
  const aboutText =
    settings?.websiteConfig?.about ||
    "Bakso Kalijogo berdiri sejak 1995 di Surabaya. Kami memakai daging sapi pilihan dan kuah kaldu yang dimasak perlahan untuk rasa yang konsisten.";

  return (
    <CustomerSubpageShell
      title="Tentang Aplikasi"
      subtitle="Informasi usaha & versi sistem"
    >
      {isLoading && !settings ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Menampilkan informasi bawaan ({error})
            </div>
          )}

          <section className="rounded-2xl border border-neutral-100 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#2D5016] text-white">
                {settings?.websiteConfig?.logoUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.websiteConfig.logoUrl}
                      alt={restaurantName}
                      className="h-full w-full object-cover"
                    />
                  </>
                ) : (
                  <Store className="h-7 w-7" />
                )}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white">
                  {restaurantName}
                </h2>
                <p className="text-sm font-medium text-[#2D5016] dark:text-emerald-400">
                  Khas Surabaya · Sejak 1995
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              {aboutText}
            </p>
          </section>

          <section className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white">
              <Info className="h-4 w-4 text-[#2D5016]" />
              Informasi Aplikasi
            </div>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Nama Aplikasi</dt>
                <dd className="font-semibold text-neutral-900 dark:text-white">
                  {restaurantName} Order App
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Versi Aplikasi</dt>
                <dd className="font-mono font-semibold text-neutral-900 dark:text-white">
                  v{pkg.version}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Berdiri Sejak</dt>
                <dd className="font-semibold text-neutral-900 dark:text-white">1995</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </CustomerSubpageShell>
  );
}
