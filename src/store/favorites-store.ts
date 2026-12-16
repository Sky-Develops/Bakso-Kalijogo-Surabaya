"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export const FAVORITES_STORAGE_KEY = "bkj_favorites";

interface FavoritesState {
  favoriteIds: string[];
  toggleFavorite: (productId: string) => boolean;
  isFavorite: (productId: string) => boolean;
  setFavoriteIds: (ids: string[]) => void;
}

export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      favoriteIds: [],

      toggleFavorite: (productId) => {
        const exists = get().favoriteIds.includes(productId);
        const next = exists
          ? get().favoriteIds.filter((id) => id !== productId)
          : [productId, ...get().favoriteIds];
        set({ favoriteIds: next });
        return !exists;
      },

      isFavorite: (productId) => get().favoriteIds.includes(productId),

      setFavoriteIds: (ids) => set({ favoriteIds: ids }),
    }),
    { name: FAVORITES_STORAGE_KEY }
  )
);

export function attachFavoritesStorageSync(): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== FAVORITES_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as {
        state?: { favoriteIds?: unknown };
      };
      const ids = parsed?.state?.favoriteIds;
      if (Array.isArray(ids)) {
        useFavoritesStore
          .getState()
          .setFavoriteIds(ids.filter((id): id is string => typeof id === "string"));
      }
    } catch {
      // ignore invalid storage payload
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}
