"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Lock, Upload, X } from "lucide-react";
import { uploadImageToBucket, validateImageFile } from "@/lib/image-upload";
import { toUserMessage } from "@/lib/supabase-errors";
import { Role } from "@/lib/permissions";
import { toast } from "sonner";

type ImageUploadFieldProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  bucket: "menu-images" | "store-assets";
  placeholder?: string;
  helperText?: string;
  canUpload?: boolean;
  role?: Role | null;
  maxDimension?: number;
  previewClassName?: string;
};

export function ImageUploadField({
  label,
  value,
  onChange,
  bucket,
  placeholder = "https://...",
  helperText = "Format JPG, PNG, WebP, atau AVIF. Maksimal 5 MB (dikompresi otomatis).",
  canUpload = true,
  role,
  maxDimension = 1200,
  previewClassName = "h-20 w-20 object-cover",
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!canUpload) {
      toast.error("Hanya OWNER atau ADMIN yang dapat mengunggah gambar.");
      return;
    }

    try {
      validateImageFile(file);
    } catch (err) {
      toast.error(toUserMessage(err, role));
      return;
    }

    setUploading(true);
    setProgress(25);

    try {
      setProgress(55);
      const { publicUrl } = await uploadImageToBucket({
        bucket,
        file,
        maxDimension,
        quality: 0.82,
        outputType: "image/webp",
        role,
      });
      setProgress(100);
      onChange(publicUrl);
      toast.success("Gambar berhasil diupload.");
    } catch (err) {
      toast.error(toUserMessage(err, role));
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 300);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 block">
        {label}
      </label>

      <div className="flex items-start gap-3">
        <div className="relative flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
          {value ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt={label} className={previewClassName} />
              {canUpload && (
                <button
                  type="button"
                  onClick={() => onChange("")}
                  aria-label={`Hapus ${label}`}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </>
          ) : (
            <ImageIcon className="h-6 w-6 text-neutral-400" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex gap-2 items-center">
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={!canUpload}
              placeholder={placeholder}
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-[#2D5016]/30 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900"
            />
            {canUpload && (
              <>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => inputRef.current?.click()}
                  className="flex h-[38px] flex-shrink-0 items-center gap-1.5 rounded-xl bg-[#2D5016] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2D5016]/90 disabled:opacity-60"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploading ? `${progress}%` : "Upload"}
                </button>
              </>
            )}
          </div>

          {uploading && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
              <div
                className="h-full bg-[#2D5016] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {canUpload ? (
            <p className="text-xs text-neutral-500">{helperText}</p>
          ) : (
            <p className="flex items-center gap-1 text-xs text-amber-600">
              <Lock className="h-3 w-3" />
              Upload gambar hanya tersedia untuk role OWNER atau ADMIN.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
