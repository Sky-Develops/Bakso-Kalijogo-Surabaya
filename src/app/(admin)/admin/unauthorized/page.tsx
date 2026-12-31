import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function AdminUnauthorizedPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-neutral-50 px-5 text-center dark:bg-neutral-950">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
        Akses Ditolak
      </h1>
      <p className="max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        Akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi admin/owner
        jika Anda merasa ini seharusnya diizinkan.
      </p>
      <Link
        href="/admin"
        className="mt-2 rounded-full bg-[#2D5016] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#2D5016]/90 active:scale-95"
      >
        Kembali ke Dashboard
      </Link>
    </div>
  );
}
