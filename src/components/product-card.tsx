"use client";

import { useEffect } from "react";
import { Product } from "@/types";
import { formatPrice } from "@/lib/mock-data";
import { useCartStore } from "@/store/cart-store";
import { attachFavoritesStorageSync, useFavoritesStore } from "@/store/favorites-store";
import { Minus, Plus, Star } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
}

export function ProductCard({ product, onOpenDetail }: ProductCardProps) {
  const { addItem, increaseQuantity, decreaseQuantity, items } = useCartStore();
  const favoriteIds = useFavoritesStore((s) => s.favoriteIds);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const isFavorited = favoriteIds.includes(product.id);

  useEffect(() => {
    return attachFavoritesStorageSync();
  }, []);

  const cartItem = items.find((i) => i.product.id === product.id);
  const isSoldOut =
    !product.isAvailable ||
    (product.stockQuantity !== undefined && product.stockQuantity <= 0);

  const handleToggleFavorite = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const added = toggleFavorite(product.id);
    toast.success(added ? "Ditambahkan ke favorit" : "Dihapus dari favorit");
  };

  return (
    <div
      className="h-full min-w-0 cursor-pointer overflow-hidden rounded-xl border border-neutral-100 bg-white shadow-sm transition-transform active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900"
      onClick={() => onOpenDetail(product)}
    >
      {/* Image Area */}
      <div className={cn("relative", isSoldOut && "bg-neutral-200 dark:bg-neutral-800")}>
        <div className="absolute left-2 top-2 z-10 flex flex-col items-start gap-1">
          {product.badge && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                product.badge === "Terlaris" ? "bg-primary" : "bg-emerald-600"
              }`}
            >
              {product.badge}
            </span>
          )}
          {isSoldOut && (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Habis
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleFavorite}
          aria-pressed={isFavorited}
          aria-label={isFavorited ? `Hapus ${product.name} dari favorit` : `Tambah ${product.name} ke favorit`}
          className="absolute right-0.5 top-0.5 z-10 flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm dark:bg-neutral-900/90">
            <Star
              className={cn(
                "h-4 w-4 transition-colors",
                isFavorited
                  ? "fill-amber-400 text-amber-400"
                  : "text-neutral-400 hover:text-amber-500"
              )}
            />
          </span>
        </button>

        <ProductImage
          src={product.imageUrl}
          alt={product.imageAlt ?? product.name}
          className={cn("h-32 w-full sm:h-36", isSoldOut && "opacity-60 grayscale")}
        />
      </div>

      {/* Info */}
      <div className="p-3">
        <p className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 leading-snug line-clamp-2">
          {product.name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-neutral-400">
          {product.servingTime && <span>{product.servingTime}</span>}
          {product.rating && <span>{product.rating} rating</span>}
          {product.stockQuantity !== undefined && (
            <span>{isSoldOut ? "Stok habis" : `Stok ${product.stockQuantity}`}</span>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-bold text-primary">
            {formatPrice(product.price)}
          </span>

          {isSoldOut ? (
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-400 dark:bg-neutral-800">
              Habis
            </span>
          ) : cartItem ? (
            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => decreaseQuantity(product.id)}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                aria-label={`Kurangi ${product.name}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-xs font-bold text-neutral-900 dark:text-white w-4 text-center">
                {cartItem.quantity}
              </span>
              <button
                type="button"
                onClick={() => increaseQuantity(product.id)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white transition hover:bg-primary/90"
                aria-label={`Tambah ${product.name}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addItem(product);
              }}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold leading-none text-white shadow-md transition-all hover:bg-primary/90 active:scale-90"
              aria-label={`Tambah ${product.name}`}
            >
              +
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
