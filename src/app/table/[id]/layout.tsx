"use client";

import { useEffect, useRef, useState, use } from "react";
import { useSearchParams } from "next/navigation";
import { useCartStore } from "@/store/cart-store";
import { Store, AlertTriangle, Loader2 } from "lucide-react";
import { resolveTableQr } from "@/lib/order-api";

export default function TableLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const setTableNumber = useCartStore((s) => s.setTableNumber);
  const initialized = useRef(false);

  const [qrValid, setQrValid] = useState<boolean | null>(null);
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      setTableNumber(id);
    }
  }, [id, setTableNumber]);

  useEffect(() => {
    const tokenFromUrl =
      searchParams.get("session") || searchParams.get("token");

    const tokenToValidate =
      tokenFromUrl ||
      (typeof window !== "undefined"
        ? window.sessionStorage.getItem("bakso_qr_token")
        : null);

    if (tokenToValidate) {
      setValidating(true);
      resolveTableQr(tokenToValidate)
        .then((res) => {
          if (res.valid) {
            setQrValid(true);
            if (typeof window !== "undefined") {
              window.sessionStorage.setItem("bakso_qr_token", tokenToValidate);
            }
          } else {
            setQrValid(false);
            if (typeof window !== "undefined") {
              window.sessionStorage.removeItem("bakso_qr_token");
            }
          }
        })
        .catch(() => {
          setQrValid(false);
        })
        .finally(() => {
          setValidating(false);
        });
    }
  }, [searchParams]);

  return (
    <div className="min-h-[100dvh] bg-neutral-50 dark:bg-neutral-950 flex justify-center">
      <div className="w-full max-w-6xl">
        <header className="sticky top-0 z-50 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 px-4 py-3 flex items-center justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#2D5016]/10 flex items-center justify-center text-[#2D5016]">
              <Store className="w-4 h-4" />
            </div>
            <span className="font-bold text-neutral-900 dark:text-white">Bakso Kalijogo</span>
          </div>
          <div className="flex items-center gap-2">
            {validating && (
              <Loader2 className="w-4 h-4 animate-spin text-neutral-400" />
            )}
            <div className="bg-[#2D5016] text-white px-3 py-1 rounded-full text-xs font-bold shadow-sm">
              🪑 Meja {id}
            </div>
          </div>
        </header>

        {qrValid === false && (
          <div className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-red-700 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            <div className="flex items-center justify-center gap-2 font-bold text-sm">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <span>Sesi meja kedaluwarsa, scan ulang QR</span>
            </div>
            <p className="mt-1 text-xs text-red-600/80">
              Sesi meja telah berakhir atau token tidak valid. Silakan scan ulang QR code di meja Anda.
            </p>
          </div>
        )}

        <main className="flex-1 pb-6 px-4 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
