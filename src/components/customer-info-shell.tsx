"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type CustomerSubpageShellProps = {
  title: string;
  subtitle?: string;
  backHref?: string;
  children: React.ReactNode;
};

export function CustomerSubpageShell({
  title,
  subtitle,
  backHref = "/profil",
  children,
}: CustomerSubpageShellProps) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-50 pb-28 dark:bg-neutral-950">
      <header className="sticky top-0 z-30 bg-[#2D5016] px-4 py-4 text-white dark:bg-[#1a3209]">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <Link
            href={backHref}
            aria-label="Kembali"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold">{title}</h1>
            {subtitle && (
              <p className="truncate text-xs text-white/70">{subtitle}</p>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-5">{children}</main>
    </div>
  );
}
