"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCcw, Upload, X } from "lucide-react";
import { uploadImageToBucket, validateImageFile } from "@/lib/image-upload";
import { updateOrder } from "@/lib/order-api";
import { createClient } from "@/utils/supabase/client";
import { toUserMessage } from "@/lib/supabase-errors";
import { Role } from "@/lib/permissions";
import { Order } from "@/types";
import { toast } from "sonner";

type DeliveryProofDialogProps = {
  order: Order | null;
  open: boolean;
  role: Role | null;
  onClose: () => void;
  onSuccess: (updatedOrder: Order) => void;
};

export function DeliveryProofDialog({
  order,
  open,
  role,
  onClose,
  onSuccess,
}: DeliveryProofDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
  }, [open]);

  if (!open || !order) return null;

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      validateImageFile(file);
    } catch (err) {
      toast.error(toUserMessage(err, role));
      return;
    }

    setSelectedFile(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleSubmit = async () => {
    if (!selectedFile) {
      toast.error("Unggah foto bukti pengantaran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    let uploadedPath: string | null = null;
    const supabase = createClient();

    try {
      const targetPath = `${order.id}/${Date.now()}.jpg`;
      const uploaded = await uploadImageToBucket({
        bucket: "delivery-proofs",
        file: selectedFile,
        path: targetPath,
        maxDimension: 1600,
        quality: 0.8,
        outputType: "image/jpeg",
        role,
      });
      uploadedPath = uploaded.path;

      const result = await updateOrder(order.id, {
        deliveryProofPath: uploadedPath,
        status: "DELIVERED",
      });

      toast.success("Bukti pengantaran diunggah dan pesanan selesai.");
      onSuccess(result.order);
      onClose();
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage.from("delivery-proofs").remove([uploadedPath]).catch(() => {});
      }
      toast.error(toUserMessage(err, role));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
              Unggah Bukti Pengantaran
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Pesanan {order.orderNumber} ({order.customerName}) wajib melampirkan foto
              bukti sebelum diselesaikan.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleSelectFile}
          className="hidden"
        />

        <div className="mt-4">
          {previewUrl ? (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview bukti pengantaran"
                  className="max-h-64 w-full object-contain"
                />
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 py-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200"
              >
                <RefreshCcw className="h-4 w-4" />
                Ganti foto
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-4 py-10 text-neutral-600 transition hover:border-[#2D5016] hover:bg-[#2D5016]/5 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
            >
              <Camera className="h-9 w-9 text-[#2D5016]" />
              <span className="text-sm font-bold">Ambil / Pilih Foto Bukti</span>
              <span className="text-xs text-neutral-400">
                Dikompresi otomatis (maksimal 1600px, &lt; 5 MB)
              </span>
            </button>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-200"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting || !selectedFile}
            onClick={() => void handleSubmit()}
            className="flex items-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2D5016]/90 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {submitting ? "Mengunggah..." : "Simpan & Selesaikan"}
          </button>
        </div>
      </div>
    </div>
  );
}
