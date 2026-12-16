"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldX, LogOut, ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { getDefaultAdminHome, Role } from "@/lib/permissions";
import { toUserMessage } from "@/lib/supabase-errors";
import { toast } from "sonner";

type UnauthorizedViewProps = {
  role: Role | null;
  email: string | null;
  isActive: boolean;
};

export function UnauthorizedView({ role, email, isActive }: UnauthorizedViewProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSwitchAccount = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.push("/admin/login");
      router.refresh();
    } catch (err) {
      toast.error(toUserMessage(err, role));
      setSigningOut(false);
    }
  };

  const backHref = isActive && role ? getDefaultAdminHome(role) : "/";

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 dark:bg-neutral-900 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 shadow-xl p-8 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
          <ShieldX className="h-8 w-8 text-red-500" />
        </div>

        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
          Akses Ditolak
        </h1>

        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-neutral-100 dark:bg-neutral-800 px-3 py-1 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
          <span>Role saat ini:</span>
          <span className="font-bold text-[#2D5016] dark:text-emerald-400">
            {role ?? "Tidak ada"}
          </span>
        </div>

        {email && (
          <p className="mt-1.5 text-xs text-neutral-400">{email}</p>
        )}

        <p className="mt-3 text-neutral-500 dark:text-neutral-400 text-sm leading-relaxed">
          Akun dengan role <strong>{role ?? "ini"}</strong> tidak memiliki izin
          untuk membuka halaman tersebut. Hubungi pemilik toko (OWNER) atau masuk
          dengan akun lain yang sesuai.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleSwitchAccount}
            disabled={signingOut}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2D5016]/90 disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Ganti akun
          </button>
          <Link
            href={backHref}
            className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-3 text-sm font-semibold text-neutral-600 dark:text-neutral-300 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
        </div>
      </div>
    </div>
  );
}
