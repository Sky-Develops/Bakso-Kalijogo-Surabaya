import { createClient } from "@/utils/supabase/client";
import { toUserMessage } from "@/lib/supabase-errors";
import { Role } from "@/lib/permissions";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export type CompressImageOptions = {
  maxDimension?: number;
  quality?: number;
  maxSizeBytes?: number;
  outputType?: "image/webp" | "image/jpeg";
};

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("File gambar tidak dapat dibaca."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export function validateImageFile(
  file: File,
  maxBytes: number = MAX_IMAGE_FILE_SIZE
): void {
  const mime = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error("Format file harus JPG, PNG, WebP, atau AVIF.");
  }
  if (file.size > maxBytes * 3) {
    // Reject absurdly huge files before trying to decode
    throw new Error("Ukuran file terlalu besar untuk diproses (maksimal 15 MB sebelum kompresi).");
  }
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<{ blob: Blob; ext: "webp" | "jpg"; contentType: string }> {
  const {
    maxDimension = 1200,
    quality = 0.82,
    maxSizeBytes = MAX_IMAGE_FILE_SIZE,
    outputType = "image/webp",
  } = options;

  validateImageFile(file, maxSizeBytes);

  const img = await loadImageElement(file);
  const longestSide = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;

  const targetWidth = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const targetHeight = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung kompresi gambar.");
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let chosenType: "image/webp" | "image/jpeg" = outputType;
  let blob = await canvasToBlob(canvas, chosenType, quality);

  // Fallback to JPEG if browser cannot encode WebP
  if (!blob || (chosenType === "image/webp" && blob.type !== "image/webp")) {
    chosenType = "image/jpeg";
    blob = await canvasToBlob(canvas, chosenType, quality);
  }

  if (!blob) {
    throw new Error("Gagal mengompresi gambar.");
  }

  // Re-try at lower quality if still above maxSizeBytes
  if (blob.size > maxSizeBytes) {
    blob = await canvasToBlob(canvas, chosenType, 0.65);
    if (!blob || blob.size > maxSizeBytes) {
      throw new Error("Ukuran gambar setelah kompresi masih melebihi 5 MB.");
    }
  }

  return {
    blob,
    ext: chosenType === "image/webp" ? "webp" : "jpg",
    contentType: chosenType,
  };
}

export async function uploadImageToBucket(params: {
  bucket: "menu-images" | "store-assets" | "delivery-proofs";
  file: File;
  path?: string;
  maxDimension?: number;
  quality?: number;
  outputType?: "image/webp" | "image/jpeg";
  role?: Role | null;
}): Promise<{ path: string; publicUrl: string }> {
  const {
    bucket,
    file,
    maxDimension = 1200,
    quality = 0.82,
    outputType = "image/webp",
    role,
  } = params;

  const compressed = await compressImageFile(file, {
    maxDimension,
    quality,
    maxSizeBytes: MAX_IMAGE_FILE_SIZE,
    outputType,
  });

  const targetPath = params.path ?? `${crypto.randomUUID()}.${compressed.ext}`;
  const supabase = createClient();

  const { error } = await supabase.storage
    .from(bucket)
    .upload(targetPath, compressed.blob, {
      cacheControl: "3600",
      contentType: compressed.contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(toUserMessage(error, role));
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(targetPath);
  return { path: targetPath, publicUrl: data.publicUrl };
}
