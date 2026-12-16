"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  Clock,
  KeyRound,
  Loader2,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { cancelMyOrder, fetchOrdersByTokens } from "@/lib/order-api";
import {
  clearSavedOrders,
  getSavedTrackingTokens,
  saveTrackingToken,
} from "@/lib/tracking-tokens";
import { toUserMessage } from "@/lib/supabase-errors";
import { formatPrice, formatDate, ORDER_STATUS_MAP } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/product-image";
import { Order } from "@/types";
import { toast } from "sonner";

export default function RiwayatPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tokenInput, setTokenInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancellingToken, setCancellingToken] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const tokens = getSavedTrackingTokens();
      if (tokens.length === 0) {
        setOrders([]);
        setError(null);
        return;
      }
      const list = await fetchOrdersByTokens(tokens);
      setOrders(list);
      setError(null);
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCancelOrder = async (order: Order) => {
    if (!order.trackingToken) return;
    const confirmed = window.confirm(`Batalkan pesanan ${order.orderNumber}?`);
    if (!confirmed) return;

    setCancellingToken(order.trackingToken);
    try {
      await cancelMyOrder(order.trackingToken);
      toast.success("Pesanan berhasil dibatalkan.");
      await loadHistory();
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setCancellingToken(null);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleAddToken = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const token = tokenInput.trim();
    if (!token) return;

    saveTrackingToken(token);
    setTokenInput("");
    toast.success("Token berhasil ditambahkan ke riwayat.");
    await loadHistory();
  };

  const handleClearHistory = () => {
    if (typeof window === "undefined") return;
    const confirm = window.confirm("Hapus seluruh riwayat pesanan yang tersimpan di perangkat ini?");
    if (!confirm) return;

    clearSavedOrders();
    setOrders([]);
    toast.success("Riwayat di perangkat ini berhasil dihapus.");
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-50 pb-28 dark:bg-neutral-950">
      <div className="bg-[#2D5016] px-4 py-5 dark:bg-[#1a3209]">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-xl font-bold text-white">Riwayat Pesanan</h1>
          <p className="mt-0.5 text-sm text-white/60">
            Pesanan tersimpan otomatis secara aman di perangkat Anda via token pelacakan.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 pt-5">
        {/* Token Input Form */}
        <form
          onSubmit={handleAddToken}
          className="mb-4 rounded-xl border border-neutral-100 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
        >
          <label className="mb-2 block text-sm font-semibold text-neutral-700 dark:text-neutral-300">
            Tambah Token Pelacakan
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                type="text"
                placeholder="Masukkan kode token pelacakan pesanan"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-3 pl-9 pr-4 text-sm outline-none transition focus:ring-2 focus:ring-primary/30 dark:border-neutral-700 dark:bg-neutral-800"
              />
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2D5016] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2D5016]/90"
            >
              <Plus className="h-4 w-4" />
              Tambahkan
            </button>
          </div>
          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
        </form>

        {orders.length > 0 && (
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              Menampilkan {orders.length} pesanan tersimpan
            </span>
            <button
              onClick={handleClearHistory}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 transition hover:text-red-700 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Riwayat
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center text-neutral-400">
            <ShoppingBag className="mb-4 h-16 w-16 opacity-30" />
            <p className="text-lg font-bold text-neutral-600 dark:text-neutral-300">
              Belum ada riwayat pesanan
            </p>
            <p className="mb-6 mt-1 text-sm">
              Pesanan baru yang Anda buat akan otomatis tersimpan di sini.
            </p>
            <Link
              href="/menu"
              className="rounded-full bg-primary px-6 py-3 font-bold text-white transition-all hover:bg-primary/90 active:scale-95"
            >
              Lihat Menu
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {orders.map((order) => {
              const status = ORDER_STATUS_MAP[order.status] ?? ORDER_STATUS_MAP["PENDING"];
              const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
              const firstItem = order.items[0];
              const tokenTarget = order.trackingToken || order.id;

              const canCancel =
                order.status === "PENDING" &&
                order.paymentStatus === "UNPAID" &&
                !!order.trackingToken;

              return (
                <div
                  key={order.id}
                  className="flex flex-col gap-3 rounded-xl border border-neutral-100 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <Link
                    href={`/pesanan/${tokenTarget}`}
                    className="flex gap-3 transition-transform active:scale-[0.98]"
                  >
                    <ProductImage
                      src={firstItem?.productImage}
                      alt={firstItem?.productName ?? order.orderNumber}
                      className="h-14 w-14 flex-shrink-0 rounded-xl"
                      sizes="56px"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-neutral-900 dark:text-white">
                          {order.orderNumber}
                        </p>
                        <span
                          className={cn(
                            "flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                            status.color
                          )}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-neutral-400">
                        <Clock className="h-3 w-3" />
                        {formatDate(order.createdAt)}
                      </p>
                      <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
                        {firstItem ? firstItem.productName : `${totalQty || 1} item`}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">
                          {formatPrice(order.totalAmount)}
                        </span>
                        <span className="flex items-center gap-0.5 text-xs font-semibold text-[#2D5016]">
                          Detail <ChevronRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </Link>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => void handleCancelOrder(order)}
                      disabled={cancellingToken === order.trackingToken}
                      className="w-full rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/30 dark:bg-red-900/10 dark:text-red-400"
                    >
                      {cancellingToken === order.trackingToken
                        ? "Membatalkan..."
                        : "Batalkan pesanan"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
