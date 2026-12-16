import { Role } from "./permissions";

export class PermissionError extends Error {
  readonly code = "PERMISSION_DENIED";
  readonly role?: Role | string | null;

  constructor(role?: Role | string | null, message?: string) {
    const roleLabel = role ? ` (role: ${role})` : "";
    super(message || `Kamu tidak punya izin untuk aksi ini${roleLabel}.`);
    this.name = "PermissionError";
    this.role = role;
  }
}

export type SupabaseLikeError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  statusCode?: string | number | null;
};

function extractErrorInfo(error: unknown): { code: string; message: string } {
  if (error instanceof PermissionError) {
    return { code: "42501", message: error.message };
  }
  if (error instanceof Error) {
    const withCode = error as Error & { code?: unknown };
    return {
      code: typeof withCode.code === "string" ? withCode.code : "",
      message: error.message || "",
    };
  }
  if (typeof error === "object" && error !== null) {
    const err = error as SupabaseLikeError;
    return {
      code: typeof err.code === "string" ? err.code : "",
      message: typeof err.message === "string" ? err.message : "",
    };
  }
  if (typeof error === "string") {
    return { code: "", message: error };
  }
  return { code: "", message: "" };
}

export function toUserMessage(
  error: unknown,
  role?: Role | string | null
): string {
  if (error instanceof PermissionError) {
    return error.message;
  }

  const { code, message } = extractErrorInfo(error);
  const lower = message.toLowerCase();

  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied") ||
    lower.includes("tidak punya izin") ||
    lower.includes("tidak memiliki hak akses")
  ) {
    if (lower.includes("(role:")) {
      return message;
    }
    return `Kamu tidak punya izin untuk aksi ini (role: ${role || "tidak diketahui"}).`;
  }

  if (
    code === "PGRST116" ||
    lower.includes("cannot coerce the result to a single json object")
  ) {
    return "Data tidak ditemukan atau kamu tidak punya izin mengubahnya.";
  }

  if (code === "P0001") {
    return message || "Permintaan ditolak oleh aturan sistem.";
  }

  if (lower.includes("bucket not found")) {
    return "Bucket penyimpanan tidak ditemukan. Pastikan bucket storage sudah dikonfigurasi.";
  }

  if (
    lower.includes("maximum allowed size") ||
    lower.includes("payload too large") ||
    lower.includes("entity too large") ||
    lower.includes("file size")
  ) {
    return "Ukuran file melebihi batas maksimal yang diizinkan.";
  }

  if (
    lower.includes("mime type") ||
    lower.includes("invalid image") ||
    lower.includes("unsupported media")
  ) {
    return "Format file tidak didukung. Gunakan JPG, PNG, WebP, atau AVIF.";
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("err_network")
  ) {
    return "Koneksi bermasalah";
  }

  if (code === "23503") {
    return "Data tidak dapat dihapus karena masih digunakan oleh data lain.";
  }

  if (code === "23505") {
    return "Data sudah ada (duplikat). Periksa nilai unik seperti nomor atau email.";
  }

  if (message) {
    return message;
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
}
