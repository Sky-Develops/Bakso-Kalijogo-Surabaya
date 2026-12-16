"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Star } from "lucide-react";
import { fetchMenu } from "@/lib/menu-api";
import { attachFavoritesStorageSync, useFavoritesStore } from "@/store/favorites-store";
import { useCartStore } from "@/store/cart-store";
import { toUserMessage } from "@/lib/supabase-errors";
import { ProductCard } from "@/components/product-card";
import { MenuDetailSheet } from "@/components/menu-detail-sheet";
import { Product } from "@/types";

export default function FavoritPage() {
  const favoriteIds = useFavoritesStore((s) => s.favoriteIds);
  const syncProducts = useCartStore((s) => s.syncProducts);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMenu();
      setProducts(data.products);
      syncProducts(data.products);
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [syncProducts]);

  useEffect(() => {
    void loadFavorites();
    return attachFavoritesStorageSync();
  }, [loadFavorites]);

  const favoriteProducts = useMemo(() => {
    const idSet = new Set(favoriteIds);
    return products.filter((p) => idSet.has(p.id) && p.isAvailable);
  }, [favoriteIds, products]);

  return (
    <>
      <div className="min-h-screen overflow-x-hidden bg-neutral-50 pb-28 dark:bg-neutral-950">
        <div className="sticky top-0 z-30 bg-[#2D5016] px-4 py-4 dark:bg-[#1a3209]">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <Link
              href="/profil"
              className="rounded-full p-1 text-white transition hover:bg-white/10"
              aria-label="Kembali ke Profil"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-white">Menu Favorit</h1>
              <p className="text-xs text-white/70">
                {favoriteProducts.length} menu pilihan tersimpan
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-4 pt-5">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700 dark:border-red-900/30 dark:bg-red-900/10 dark:text-red-300">
              <p className="font-semibold">{error}</p>
              <button
                type="button"
                onClick={() => void loadFavorites()}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white"
              >
                Coba Lagi
              </button>
            </div>
          ) : favoriteProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-100 bg-white px-6 py-16 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500 dark:bg-amber-900/20">
                <Star className="h-8 w-8" />
              </div>
              <p className="max-w-sm text-sm font-medium text-neutral-600 dark:text-neutral-300">
                Belum ada menu favorit. Tap bintang pada menu untuk menambahkan.
              </p>
              <Link
                href="/menu"
                className="mt-5 rounded-full bg-[#2D5016] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#2D5016]/90"
              >
                Jelajahi Menu
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {favoriteProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenDetail={setSelectedProduct}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <MenuDetailSheet
        product={selectedProduct}
        open={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
