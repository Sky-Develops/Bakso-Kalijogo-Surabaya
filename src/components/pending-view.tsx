"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock, Loader2, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { toUserMessage } from "@/lib/supabase-errors";
import { toast } from "sonner";

type PendingViewProps = {
  email: string | null;
  fullName: string | null;
};

export function PendingView({ email, fullName }: PendingViewProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.push("/admin/login");
      router.refresh();
    } catch (err) {
      toast.error(toUserMessage(err));
      setSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 dark:bg-neutral-900 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 shadow-xl p-8 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/20">
          <Clock className="h-8 w-8 text-amber-600" />
        </div>

        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
          Menunggu Persetujuan
        </h1>

        <p className="mt-3 text-sm font-medium text-neutral-700 dark:text-neutral-200">
          Akun kamu menunggu persetujuan admin
        </p>

        {(fullName || email) && (
          <p className="mt-2 text-xs text-neutral-400">
            {fullName ? `${fullName} · ` : ""}
            {email}
          </p>
        )}

        <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
          Hubungi pemilik toko (OWNER) atau admin untuk mengaktifkan akun dan
          menetapkan peran kamu sebelum masuk ke dashboard.
        </p>

        <div className="mt-8">
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2D5016]/90 disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
