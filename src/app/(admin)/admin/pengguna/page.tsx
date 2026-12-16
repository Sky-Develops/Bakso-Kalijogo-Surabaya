"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCcw,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { Role } from "@/lib/permissions";
import { toUserMessage } from "@/lib/supabase-errors";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  username: string | null;
  role: Role;
  is_active: boolean;
  created_at?: string;
};

const ROLE_BADGE: Record<Role, string> = {
  OWNER: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  ADMIN: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  KASIR: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  DAPUR: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

const ALL_ROLE_OPTIONS: Role[] = ["OWNER", "ADMIN", "KASIR", "DAPUR"];
const ADMIN_ASSIGNABLE_ROLES: Role[] = ["KASIR", "DAPUR"];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState<Role>("KASIR");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const json = (await res.json()) as {
        users?: ProfileRow[];
        currentUserId?: string;
        currentRole?: Role;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat daftar pengguna.");
      }
      setUsers(json.users ?? []);
      setCurrentUserId(json.currentUserId ?? null);
      setCurrentRole(json.currentRole ?? null);
    } catch (err) {
      const msg = toUserMessage(err, currentRole);
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [currentRole]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleUpdateUser = async (
    target: ProfileRow,
    patch: { role?: Role; isActive?: boolean }
  ) => {
    setSavingId(target.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, ...patch }),
      });
      const json = (await res.json()) as { user?: ProfileRow; error?: string };
      if (!res.ok || !json.user) {
        throw new Error(json.error || "Gagal memperbarui pengguna.");
      }
      setUsers((prev) => prev.map((u) => (u.id === target.id ? json.user! : u)));
      toast.success(
        patch.isActive !== undefined
          ? json.user.is_active
            ? "Akun berhasil diaktifkan."
            : "Akun berhasil dinonaktifkan."
          : `Role diubah menjadi ${json.user.role}.`
      );
    } catch (err) {
      toast.error(toUserMessage(err, currentRole));
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          fullName: newFullName.trim() || undefined,
          phone: newPhone.trim() || undefined,
          role: newRole,
          isActive: true,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Gagal mendaftarkan akun.");
      }
      toast.success(json.message || "Akun berhasil ditambahkan.");
      setNewFullName("");
      setNewEmail("");
      setNewPassword("");
      setNewPhone("");
      setNewRole("KASIR");
      setCreateOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(toUserMessage(err, currentRole));
    } finally {
      setCreating(false);
    }
  };

  const canModifyTarget = (target: ProfileRow) => {
    if (target.id === currentUserId) return false;
    if (currentRole === "OWNER") return true;
    if (currentRole === "ADMIN") {
      return target.role !== "OWNER" && target.role !== "ADMIN";
    }
    return false;
  };

  const assignableRoles =
    currentRole === "OWNER" ? ALL_ROLE_OPTIONS : ADMIN_ASSIGNABLE_ROLES;

  const pendingCount = users.filter((u) => !u.is_active).length;

  return (
    <div className="space-y-5 overflow-x-hidden">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-[#2D5016]" />
            Manajemen Pengguna
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Kelola aktivasi akun staf dan penetapan role ({users.length} pengguna
            {pendingCount > 0 ? `, ${pendingCount} menunggu persetujuan` : ""}).
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200"
          >
            <RefreshCcw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2 text-sm font-bold text-white hover:bg-[#2D5016]/90"
          >
            <Plus className="h-4 w-4" />
            Tambah Pengguna
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
        </div>
      ) : errorMsg ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/30 dark:bg-red-900/10">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-500" />
          <p className="font-semibold text-red-700 dark:text-red-300">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-12 text-center text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">
          <UserCog className="mx-auto mb-3 h-10 w-10 opacity-30" />
          <p className="font-semibold">Belum ada pengguna terdaftar.</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              const editable = canModifyTarget(u);
              const busy = savingId === u.id;
              return (
                <div
                  key={u.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-neutral-900 dark:text-white truncate">
                        {u.full_name || "Tanpa Nama"}
                        {isSelf && (
                          <span className="ml-2 text-[10px] font-semibold text-neutral-400">
                            (Akun Anda)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">{u.email || "-"}</p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold flex-shrink-0",
                        ROLE_BADGE[u.role]
                      )}
                    >
                      {u.role}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {u.is_active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        Menunggu persetujuan
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <select
                      value={u.role}
                      disabled={!editable || busy}
                      onChange={(e) =>
                        void handleUpdateUser(u, { role: e.target.value as Role })
                      }
                      aria-label={`Ubah role ${u.email ?? u.id}`}
                      className="rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-xs font-semibold disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900"
                    >
                      {!assignableRoles.includes(u.role) && (
                        <option value={u.role}>{u.role}</option>
                      )}
                      {assignableRoles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={!editable || busy}
                      onClick={() =>
                        void handleUpdateUser(u, { isActive: !u.is_active })
                      }
                      className={cn(
                        "rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-50",
                        u.is_active
                          ? "border border-red-200 bg-red-50 text-red-600"
                          : "bg-[#2D5016] text-white"
                      )}
                    >
                      {busy
                        ? "Menyimpan..."
                        : u.is_active
                        ? "Nonaktifkan"
                        : "Aktifkan"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 font-medium text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
                  <tr>
                    <th className="px-5 py-3.5">Nama</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {users.map((u) => {
                    const isSelf = u.id === currentUserId;
                    const editable = canModifyTarget(u);
                    const busy = savingId === u.id;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-neutral-900 dark:text-white">
                            {u.full_name || "Tanpa Nama"}
                            {isSelf && (
                              <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800">
                                Anda
                              </span>
                            )}
                          </p>
                          {u.phone && (
                            <p className="text-xs text-neutral-400">{u.phone}</p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-neutral-600 dark:text-neutral-300">
                          {u.email || "-"}
                        </td>
                        <td className="px-5 py-4">
                          <select
                            value={u.role}
                            disabled={!editable || busy}
                            onChange={(e) =>
                              void handleUpdateUser(u, { role: e.target.value as Role })
                            }
                            aria-label={`Ubah role ${u.email ?? u.id}`}
                            className={cn(
                              "rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900"
                            )}
                          >
                            {!assignableRoles.includes(u.role) && (
                              <option value={u.role}>{u.role}</option>
                            )}
                            {assignableRoles.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-4">
                          {u.is_active ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                              <ShieldCheck className="h-3.5 w-3.5" /> Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                              Menunggu persetujuan
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            disabled={!editable || busy}
                            title={
                              isSelf
                                ? "Tidak dapat mengubah akun sendiri"
                                : !editable
                                ? "Hanya OWNER yang dapat mengubah akun ini"
                                : undefined
                            }
                            onClick={() =>
                              void handleUpdateUser(u, { isActive: !u.is_active })
                            }
                            className={cn(
                              "rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40",
                              u.is_active
                                ? "bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400"
                                : "bg-[#2D5016] text-white hover:bg-[#2D5016]/90"
                            )}
                          >
                            {busy
                              ? "Menyimpan..."
                              : u.is_active
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4">
          <div className="mx-auto my-10 max-w-lg rounded-2xl bg-white shadow-xl dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-neutral-800">
              <div>
                <h2 className="text-lg font-bold">Tambah Pengguna Staf</h2>
                <p className="text-xs text-neutral-500">
                  {currentRole === "OWNER"
                    ? "OWNER dapat mendaftarkan semua role."
                    : "ADMIN dapat mendaftarkan role KASIR atau DAPUR."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="grid gap-4 p-4">
              <label className="grid gap-1.5 text-sm font-semibold">
                Nama Lengkap
                <input
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Nama staf"
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal dark:border-neutral-700 dark:bg-neutral-900"
                />
              </label>

              <label className="grid gap-1.5 text-sm font-semibold">
                Email *
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="staf@kalijogo.com"
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal dark:border-neutral-700 dark:bg-neutral-900"
                />
              </label>

              <label className="grid gap-1.5 text-sm font-semibold">
                Password *
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal dark:border-neutral-700 dark:bg-neutral-900"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-semibold">
                  No. HP (opsional)
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal dark:border-neutral-700 dark:bg-neutral-900"
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-semibold">
                  Role *
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                    className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal dark:border-neutral-700 dark:bg-neutral-900"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-bold dark:border-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex items-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
