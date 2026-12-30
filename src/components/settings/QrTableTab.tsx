"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RefreshCcw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import {
  createTable,
  deleteTable,
  fetchTables,
  generateAllTableQrs,
  regenerateTableQr,
} from "@/lib/table-api";
import {
  downloadTableQrPng,
  printTableQrs,
  TableQrSvg,
} from "@/components/table-qr-code";
import { cn } from "@/lib/utils";
import { DiningTable } from "@/types";

function hasActiveQr(table: DiningTable) {
  return Boolean(table.qrCodeUrl && table.activeQrSession);
}

export function QrTableTab() {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [newTableNum, setNewTableNum] = useState("");
  const [newTableCap, setNewTableCap] = useState("4");

  useEffect(() => {
    let active = true;

    fetchTables()
      .then((result) => {
        if (active) setTables(result.tables);
      })
      .catch((error) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Gagal memuat meja.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const missingQrCount = useMemo(
    () => tables.filter((table) => !hasActiveQr(table)).length,
    [tables]
  );

  const handleAddTable = async () => {
    const num = Number(newTableNum);
    const cap = Number(newTableCap);

    if (!Number.isInteger(num) || num <= 0) {
      toast.error("Masukkan nomor meja yang valid.");
      return;
    }

    if (!Number.isInteger(cap) || cap <= 0) {
      toast.error("Masukkan kapasitas kursi yang valid.");
      return;
    }

    if (tables.some((table) => table.number === num)) {
      toast.error(`Meja nomor ${num} sudah ada.`);
      return;
    }

    setAdding(true);
    try {
      const { table } = await createTable({
        number: num,
        capacity: cap,
        status: "AVAILABLE",
      });
      setTables((current) => [...current, table].sort((a, b) => a.number - b.number));
      setNewTableNum("");
      toast.success(`Meja ${num} ditambahkan beserta QR code.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menambah meja.");
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteTable = async (id: string, num: number) => {
    if (!window.confirm(`Hapus meja nomor ${num}?`)) return;

    try {
      await deleteTable(id);
      setTables((current) => current.filter((table) => table.id !== id));
      toast.success(`Meja ${num} dihapus.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menghapus meja.");
    }
  };

  const handleGenerateQr = async (table: DiningTable) => {
    setGeneratingId(table.id);
    try {
      const { table: updated } = await regenerateTableQr(table.id);
      setTables((current) =>
        current.map((item) => (item.id === table.id ? updated : item))
      );
      toast.success(
        table.qrCodeUrl
          ? `QR Meja ${table.number} dibuat ulang.`
          : `QR Meja ${table.number} berhasil digenerate.`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuat QR meja.");
    } finally {
      setGeneratingId(null);
    }
  };

  const handleGenerateAll = async () => {
    if (tables.length === 0) return;

    const mode = missingQrCount > 0 ? "missing" : "all";
    if (mode === "all") {
      const confirmed = window.confirm(
        "Semua meja sudah memiliki QR aktif. Buat ulang QR untuk semua meja?"
      );
      if (!confirmed) return;
    }

    setGeneratingAll(true);
    try {
      const result = await generateAllTableQrs(mode);
      setTables(result.tables);
      toast.success(
        result.generatedCount > 0
          ? `Berhasil generate QR untuk ${result.generatedCount} meja.`
          : "Semua meja sudah memiliki QR aktif."
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal generate QR meja.");
    } finally {
      setGeneratingAll(false);
    }
  };

  const copyQrUrl = (table: DiningTable) => {
    if (!table.qrCodeUrl) {
      toast.error("QR belum digenerate.");
      return;
    }
    navigator.clipboard.writeText(table.qrCodeUrl).catch(() => {});
    toast.success(`Link QR Meja ${table.number} disalin.`);
  };

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-neutral-900 dark:text-white">
              <QrCode className="h-5 w-5" /> Kelola Meja &amp; QR
            </h2>
            <p className="text-sm text-neutral-500">
              Tambah meja, generate QR session, lihat semua QR meja, dan cetak untuk pelanggan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void handleGenerateAll()}
              disabled={generatingAll || loading || tables.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-[#2D5016] bg-[#2D5016]/10 px-3 py-2 text-xs font-bold text-[#2D5016] transition-colors hover:bg-[#2D5016]/15 disabled:opacity-50"
            >
              {generatingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCcw className="h-3.5 w-3.5" />
              )}
              {missingQrCount > 0
                ? `Generate QR (${missingQrCount})`
                : "Generate Ulang Semua"}
            </button>
            <button
              onClick={() => printTableQrs(tables, "settings-qr-svg-")}
              disabled={loading || tables.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-3 py-2 text-xs font-bold text-neutral-700 transition-colors hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Semua QR
            </button>
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-3 rounded-xl border border-neutral-100 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-semibold text-neutral-500">Nomor Meja</label>
            <input
              type="number"
              min="1"
              value={newTableNum}
              onChange={(event) => setNewTableNum(event.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
              placeholder="Misal: 11"
            />
          </div>
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-semibold text-neutral-500">Kapasitas</label>
            <input
              type="number"
              min="1"
              value={newTableCap}
              onChange={(event) => setNewTableCap(event.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
          <button
            onClick={() => void handleAddTable()}
            disabled={adding}
            className="flex h-[38px] items-center justify-center gap-1 rounded-lg bg-[#2D5016] px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-[#2D5016]/90 disabled:opacity-50"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tambah
          </button>
        </div>

        {loading ? (
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-neutral-100 dark:bg-neutral-800" />
            ))}
          </div>
        ) : tables.length === 0 ? (
          <div className="py-12 text-center text-sm text-neutral-500">
            Belum ada meja. Tambahkan meja terlebih dahulu.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => {
              const qrReady = hasActiveQr(table);
              const isGenerating = generatingId === table.id;

              return (
                <div
                  key={table.id}
                  className="group relative flex flex-col items-center justify-between overflow-hidden rounded-xl border border-neutral-200 p-4 text-center dark:border-neutral-800"
                >
                  <button
                    onClick={() => void handleDeleteTable(table.id, table.number)}
                    title={`Hapus Meja ${table.number}`}
                    className="absolute right-2 top-2 rounded-md bg-red-100 p-1.5 text-red-600 opacity-80 transition-opacity hover:bg-red-200 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  <div className="mb-3">
                    <h3 className="text-lg font-bold">Meja {table.number}</h3>
                    <p className="text-xs text-neutral-500">{table.capacity} Kursi</p>
                    <span
                      className={cn(
                        "mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold",
                        qrReady
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                      )}
                    >
                      {qrReady ? "QR Aktif" : "Belum Digenerate"}
                    </span>
                  </div>

                  <div className="mb-3 flex h-32 w-32 items-center justify-center rounded-lg border border-neutral-200 bg-white p-2 shadow-sm">
                    {table.qrCodeUrl ? (
                      <TableQrSvg
                        id={`settings-qr-svg-${table.id}`}
                        value={table.qrCodeUrl}
                        size={112}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-neutral-400">
                        <QrCode className="h-8 w-8 opacity-40" />
                        <span className="text-[10px]">Belum ada QR</span>
                      </div>
                    )}
                  </div>

                  <div className="grid w-full grid-cols-2 gap-1.5">
                    <button
                      onClick={() => void handleGenerateQr(table)}
                      disabled={isGenerating}
                      className={cn(
                        "flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                        qrReady
                          ? "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                          : "bg-[#2D5016] text-white hover:bg-[#2D5016]/90"
                      )}
                    >
                      {isGenerating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCcw className="h-3.5 w-3.5" />
                      )}
                      {qrReady ? "Ulang QR" : "Generate"}
                    </button>
                    <button
                      onClick={() => printTableQrs([table], "settings-qr-svg-")}
                      disabled={!table.qrCodeUrl}
                      className="flex items-center justify-center gap-1 rounded-lg bg-neutral-100 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Cetak
                    </button>
                    <button
                      onClick={() => copyQrUrl(table)}
                      disabled={!table.qrCodeUrl}
                      className="flex items-center justify-center gap-1 rounded-lg bg-neutral-100 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin
                    </button>
                    <button
                      onClick={() =>
                        downloadTableQrPng(`settings-qr-svg-${table.id}`, table.number)
                      }
                      disabled={!table.qrCodeUrl}
                      className="flex items-center justify-center gap-1 rounded-lg bg-neutral-100 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PNG
                    </button>
                  </div>

                  {table.qrCodeUrl && (
                    <Link
                      href={table.qrCodeUrl}
                      target="_blank"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D5016] hover:underline"
                    >
                      Buka Link Meja <ExternalLink className="h-3 w-3" />
                    </Link>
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
