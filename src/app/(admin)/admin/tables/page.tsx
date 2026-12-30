"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Clock,
  Copy,
  Download,
  Edit,
  ExternalLink,
  Grid,
  LayoutGrid,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RefreshCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  createTable,
  deleteTable,
  fetchTables,
  generateAllTableQrs,
  regenerateTableQr,
  updateTable,
} from "@/lib/table-api";
import { fetchOrder } from "@/lib/order-api";
import { formatPrice } from "@/lib/mock-data";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";
import { DiningTable, Order, TableStatus } from "@/types";
import {
  downloadTableQrPng,
  printTableQrs,
  TableQrSvg,
} from "@/components/table-qr-code";
import { toast } from "sonner";

type TableStatusFilter = "ALL" | TableStatus;
type TableFormState = {
  number: string;
  capacity: string;
  status: TableStatus;
};

const EMPTY_FORM: TableFormState = {
  number: "",
  capacity: "4",
  status: "AVAILABLE",
};

const STATUS_TABS: { id: TableStatusFilter; label: string }[] = [
  { id: "ALL", label: "Semua" },
  { id: "AVAILABLE", label: "Tersedia" },
  { id: "OCCUPIED", label: "Terisi" },
  { id: "RESERVED", label: "Reservasi" },
];

const STATUS_LABEL: Record<TableStatus, string> = {
  AVAILABLE: "Tersedia",
  OCCUPIED: "Terisi",
  RESERVED: "Reservasi",
};

const STATUS_STYLE: Record<TableStatus, string> = {
  AVAILABLE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
  OCCUPIED: "bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300",
  RESERVED: "bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300",
};

function hasActiveQr(table: DiningTable) {
  return Boolean(table.qrCodeUrl && table.activeQrSession);
}

export default function AdminTablesPage() {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TableStatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingTableId, setGeneratingTableId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [allQrOpen, setAllQrOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [form, setForm] = useState<TableFormState>(EMPTY_FORM);
  const [qrPreview, setQrPreview] = useState<DiningTable | null>(null);
  const [orderDetailPreview, setOrderDetailPreview] = useState<Order | null>(null);
  const [loadingOrder, setLoadingOrder] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    try {
      const result = await fetchTables();
      setTables(result.tables);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memuat meja.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadTables();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadTables]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-tables")
      .on("postgres_changes", { event: "*", schema: "public", table: "dining_tables" }, () =>
        void loadTables()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "qr_sessions" }, () =>
        void loadTables()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        void loadTables()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadTables]);

  const filteredTables = useMemo(() => {
    return tables.filter((table) => {
      const matchStatus = filter === "ALL" || table.status === filter;
      const matchSearch = table.number.toString().includes(search.trim());
      return matchStatus && matchSearch;
    });
  }, [filter, search, tables]);

  const missingQrCount = useMemo(
    () => tables.filter((table) => !hasActiveQr(table)).length,
    [tables]
  );

  const openCreateForm = () => {
    const maxNumber = tables.reduce((max, table) => Math.max(max, table.number), 0);
    setEditingTable(null);
    setForm({ ...EMPTY_FORM, number: (maxNumber + 1).toString() });
    setFormOpen(true);
  };

  const openEditForm = (table: DiningTable) => {
    setEditingTable(table);
    setForm({
      number: table.number.toString(),
      capacity: table.capacity.toString(),
      status: table.status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = {
        number: Number(form.number),
        capacity: Number(form.capacity),
        status: form.status,
      };
      let result = editingTable
        ? await updateTable(editingTable.id, payload)
        : await createTable(payload);

      if (editingTable && editingTable.number !== payload.number) {
        result = await regenerateTableQr(editingTable.id);
      }

      setTables((current) => {
        if (editingTable) {
          return current.map((table) =>
            table.id === editingTable.id ? result.table : table
          );
        }

        return [...current, result.table].sort((a, b) => a.number - b.number);
      });
      toast.success(editingTable ? "Meja berhasil diperbarui." : "Meja berhasil ditambahkan.");
      setFormOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan meja.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (table: DiningTable, status: TableStatus) => {
    try {
      const result = await updateTable(table.id, { status });
      setTables((current) =>
        current.map((item) => (item.id === table.id ? result.table : item))
      );
      toast.success(`Status meja ${table.number} diperbarui.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengubah status meja.");
    }
  };

  const handleDelete = async (table: DiningTable) => {
    const ok = window.confirm(`Hapus Meja ${table.number}?`);
    if (!ok) return;

    try {
      await deleteTable(table.id);
      setTables((current) => current.filter((item) => item.id !== table.id));
      toast.success("Meja berhasil dihapus.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menghapus meja.");
    }
  };

  const handleRegenerateQr = async (table: DiningTable, openModal = true) => {
    setGeneratingTableId(table.id);
    try {
      const result = await regenerateTableQr(table.id);
      setTables((current) =>
        current.map((item) => (item.id === table.id ? result.table : item))
      );
      if (openModal || qrPreview?.id === table.id) {
        setQrPreview(result.table);
      }
      toast.success(
        table.qrCodeUrl
          ? `QR Meja ${table.number} dibuat ulang.`
          : `QR Meja ${table.number} berhasil digenerate.`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuat QR meja.");
    } finally {
      setGeneratingTableId(null);
    }
  };

  const handleBulkGenerateQr = async (requestedMode?: "missing" | "all") => {
    if (tables.length === 0) {
      toast.error("Belum ada meja untuk digenerate QR.");
      return;
    }

    const mode = requestedMode ?? (missingQrCount > 0 ? "missing" : "all");
    if (mode === "all" && missingQrCount === 0) {
      const confirmed = window.confirm(
        "Semua meja sudah memiliki QR aktif. Buat ulang QR untuk semua meja?"
      );
      if (!confirmed) return;
    }

    setGeneratingAll(true);
    try {
      const result = await generateAllTableQrs(mode);
      setTables(result.tables);
      if (qrPreview) {
        const updatedPreview = result.tables.find((item) => item.id === qrPreview.id);
        if (updatedPreview) setQrPreview(updatedPreview);
      }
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
      toast.error("QR belum dibuat untuk meja ini.");
      return;
    }

    navigator.clipboard.writeText(table.qrCodeUrl).catch(() => {});
    toast.success("Link QR disalin.");
  };

  const handleViewOrder = async (orderId: string) => {
    setLoadingOrder(orderId);
    try {
      const { order } = await fetchOrder(orderId);
      setOrderDetailPreview(order);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memuat detail pesanan.");
    } finally {
      setLoadingOrder(null);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-6rem)] flex-col gap-5 overflow-x-hidden">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manajemen Meja</h1>
          <p className="mt-1 text-neutral-500 dark:text-neutral-400">
            Kelola meja, status dine-in, serta generate dan lihat semua QR Code meja.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            onClick={() => setAllQrOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-bold text-neutral-700 shadow-sm transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <Grid className="h-4 w-4" />
            Lihat Semua QR ({tables.length})
          </button>
          <button
            onClick={() => void handleBulkGenerateQr()}
            disabled={generatingAll || loading || tables.length === 0}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#2D5016] bg-[#2D5016]/10 px-4 py-2 text-sm font-bold text-[#2D5016] transition-colors hover:bg-[#2D5016]/15 disabled:opacity-50 dark:border-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
          >
            {generatingAll ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            {missingQrCount > 0
              ? `Generate QR (${missingQrCount})`
              : "Generate Ulang Semua QR"}
          </button>
          <button
            onClick={() => printTableQrs(tables, "table-card-qr-")}
            disabled={loading || tables.length === 0}
            className="flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-bold text-neutral-700 shadow-sm transition-colors hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <Printer className="h-4 w-4" />
            Cetak Semua QR
          </button>
          <button
            onClick={openCreateForm}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2D5016]/90"
          >
            <Plus className="h-4 w-4" />
            Tambah Meja
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row print:hidden">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Cari nomor meja..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#2D5016]/50 dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
                filter === tab.id
                  ? "bg-[#2D5016] text-white"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:grid-cols-2">
          {filteredTables.map((table) => {
            const qrReady = hasActiveQr(table);
            const isGenerating = generatingTableId === table.id;

            return (
              <div
                key={table.id}
                className="overflow-hidden rounded-xl border border-neutral-200 bg-white transition-all hover:border-[#2D5016]/50 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div
                  className={cn(
                    "flex items-center justify-between border-b border-neutral-100 p-3 dark:border-neutral-800",
                    table.status === "AVAILABLE"
                      ? "bg-emerald-50 dark:bg-emerald-900/10"
                      : table.status === "OCCUPIED"
                      ? "bg-amber-50 dark:bg-amber-900/10"
                      : "bg-blue-50 dark:bg-blue-900/10"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 text-[#2D5016]" />
                    <span className="font-bold text-neutral-900 dark:text-white">
                      Meja {table.number}
                    </span>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", STATUS_STYLE[table.status])}>
                    {STATUS_LABEL[table.status]}
                  </span>
                </div>

                <div className="grid gap-4 p-4">
                  <div className="grid grid-cols-[116px_1fr] gap-4">
                    <button
                      type="button"
                      onClick={() => setQrPreview(table)}
                      title="Klik untuk memperbesar QR"
                      className="flex items-center justify-center rounded-xl border border-neutral-100 bg-neutral-50 p-2 transition hover:border-[#2D5016]/40 dark:border-neutral-800 dark:bg-neutral-900"
                    >
                      {table.qrCodeUrl ? (
                        <TableQrSvg
                          id={`table-card-qr-${table.id}`}
                          value={table.qrCodeUrl}
                          size={96}
                          className="h-24 w-24 rounded-lg bg-white"
                        />
                      ) : (
                        <div className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg bg-white text-neutral-400 dark:bg-neutral-950">
                          <QrCode className="h-8 w-8 opacity-40" />
                          <span className="text-[10px] font-medium">Belum ada QR</span>
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 text-sm">
                      <p className="text-neutral-500">Kapasitas</p>
                      <p className="font-bold text-neutral-900 dark:text-white">
                        {table.capacity} orang
                      </p>
                      <p className="mt-3 text-neutral-500">QR Session</p>
                      <p
                        className={cn(
                          "truncate text-xs font-semibold",
                          qrReady
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {qrReady ? "Aktif" : "Belum digenerate"}
                      </p>
                      {table.currentOrder && (
                        <button
                          onClick={() => handleViewOrder(table.currentOrder!.id)}
                          disabled={loadingOrder === table.currentOrder!.id}
                          className="mt-3 w-full rounded-lg bg-neutral-50 p-2 text-left transition-colors hover:bg-neutral-100 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-bold text-amber-600">
                            <span className="flex items-center gap-1">
                              {loadingOrder === table.currentOrder!.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Clock className="h-3.5 w-3.5" />
                              )}
                              {table.currentOrder.orderNumber}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-neutral-500">
                            {formatPrice(table.currentOrder.totalAmount)}
                          </p>
                          <p className="mt-1 text-[10px] font-medium text-neutral-400">
                            Lihat Detail →
                          </p>
                        </button>
                      )}
                      {!table.currentOrder && table.status === "AVAILABLE" && (
                        <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald-600">
                          <CheckCircle className="h-3.5 w-3.5" />
                          Siap digunakan
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 print:hidden">
                    <button
                      onClick={() => void handleRegenerateQr(table)}
                      disabled={isGenerating}
                      className={cn(
                        "flex items-center justify-center gap-1 rounded-lg border py-2 text-xs font-bold transition-colors disabled:opacity-50",
                        qrReady
                          ? "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
                          : "border-[#2D5016] bg-[#2D5016] text-white hover:bg-[#2D5016]/90"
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
                      onClick={() => copyQrUrl(table)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-neutral-200 py-2 text-xs font-bold hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin
                    </button>
                    <button
                      onClick={() => openEditForm(table)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-neutral-200 py-2 text-xs font-bold hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
                    >
                      <Edit className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 print:hidden">
                    {(["AVAILABLE", "OCCUPIED", "RESERVED"] as TableStatus[]).map((status) => (
                      <button
                        key={status}
                        onClick={() => void handleStatusChange(table, status)}
                        className={cn(
                          "rounded-lg px-2 py-2 text-[11px] font-bold",
                          table.status === status
                            ? "bg-[#2D5016] text-white"
                            : "bg-neutral-100 text-neutral-500 dark:bg-neutral-900"
                        )}
                      >
                        {STATUS_LABEL[status]}
                      </button>
                    ))}
                  </div>

                  <div className="hidden print:block">
                    <p className="break-all text-xs text-neutral-500">{table.qrCodeUrl}</p>
                  </div>

                  <div className="flex justify-between gap-2 print:hidden">
                    {table.qrCodeUrl ? (
                      <Link
                        href={table.qrCodeUrl}
                        target="_blank"
                        className="flex items-center gap-1 text-xs font-bold text-[#2D5016]"
                      >
                        Buka QR <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-neutral-400">QR belum dibuat</span>
                    )}
                    <button
                      onClick={() => void handleDelete(table)}
                      className="flex items-center gap-1 text-xs font-bold text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredTables.length === 0 && (
            <div className="col-span-full py-16 text-center text-neutral-500">
              Tidak ada meja yang ditemukan.
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 print:hidden">
          <div className="mx-auto my-10 max-w-xl rounded-xl bg-white shadow-xl dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-neutral-800">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  {editingTable ? "Edit Meja" : "Tambah Meja"}
                </h2>
                <p className="text-sm text-neutral-500">
                  Meja baru otomatis dibuatkan QR session.
                </p>
              </div>
              <button
                onClick={() => setFormOpen(false)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-semibold">
                  Nomor Meja
                  <input
                    value={form.number}
                    onChange={(event) => setForm({ ...form, number: event.target.value })}
                    type="number"
                    min="1"
                    className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-[#2D5016]/30 dark:border-neutral-700 dark:bg-neutral-900"
                    required
                  />
                </label>

                <label className="grid gap-1.5 text-sm font-semibold">
                  Kapasitas
                  <input
                    value={form.capacity}
                    onChange={(event) => setForm({ ...form, capacity: event.target.value })}
                    type="number"
                    min="1"
                    className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-[#2D5016]/30 dark:border-neutral-700 dark:bg-neutral-900"
                    required
                  />
                </label>
              </div>

              <label className="grid gap-1.5 text-sm font-semibold">
                Status
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as TableStatus })
                  }
                  className="rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-[#2D5016]/30 dark:border-neutral-700 dark:bg-neutral-900"
                >
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="OCCUPIED">Terisi</option>
                  <option value="RESERVED">Reservasi</option>
                </select>
              </label>

              <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 pt-4 dark:border-neutral-800 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-bold dark:border-neutral-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Meja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrPreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 print:hidden">
          <div className="mx-auto my-10 max-w-sm rounded-xl bg-white p-5 text-center shadow-xl dark:bg-neutral-950">
            <div className="flex items-center justify-between text-left">
              <div>
                <h2 className="text-lg font-bold">QR Meja {qrPreview.number}</h2>
                <p className="text-sm text-neutral-500">Scan untuk membuka menu meja.</p>
              </div>
              <button
                onClick={() => setQrPreview(null)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex justify-center rounded-xl bg-neutral-50 p-4 dark:bg-neutral-900">
              {qrPreview.qrCodeUrl ? (
                <TableQrSvg
                  id={`preview-qr-${qrPreview.id}`}
                  value={qrPreview.qrCodeUrl}
                  size={192}
                  className="h-48 w-48 rounded-lg bg-white"
                />
              ) : (
                <div className="flex h-48 w-48 flex-col items-center justify-center gap-2 rounded-lg bg-white text-neutral-400 dark:bg-neutral-950">
                  <QrCode className="h-14 w-14 opacity-40" />
                  <span className="text-xs">QR belum dibuat</span>
                </div>
              )}
            </div>
            <p className="mt-3 break-all text-xs text-neutral-500">
              {qrPreview.qrCodeUrl ?? "QR belum dibuat untuk meja ini."}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => void handleRegenerateQr(qrPreview, true)}
                disabled={generatingTableId === qrPreview.id}
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-[#2D5016] bg-[#2D5016]/10 px-4 py-2 text-sm font-bold text-[#2D5016] disabled:opacity-50"
              >
                {generatingTableId === qrPreview.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCcw className="h-4 w-4" />
                )}
                {qrPreview.qrCodeUrl ? "Generate Ulang QR" : "Generate QR Sekarang"}
              </button>
              <button
                onClick={() => copyQrUrl(qrPreview)}
                disabled={!qrPreview.qrCodeUrl}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-sm font-bold disabled:opacity-50 dark:border-neutral-700"
              >
                <Copy className="h-4 w-4" />
                Salin Link
              </button>
              <button
                onClick={() =>
                  downloadTableQrPng(`preview-qr-${qrPreview.id}`, qrPreview.number)
                }
                disabled={!qrPreview.qrCodeUrl}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-sm font-bold disabled:opacity-50 dark:border-neutral-700"
              >
                <Download className="h-4 w-4" />
                Unduh PNG
              </button>
              <button
                onClick={() => printTableQrs([qrPreview], "preview-qr-")}
                disabled={!qrPreview.qrCodeUrl}
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-[#2D5016] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                <Printer className="h-4 w-4" />
                Cetak QR Meja {qrPreview.number}
              </button>
            </div>
          </div>
        </div>
      )}

      {allQrOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 print:hidden">
          <div className="mx-auto my-6 max-w-5xl rounded-2xl bg-white shadow-xl dark:bg-neutral-950">
            <div className="flex flex-col gap-3 border-b border-neutral-100 p-5 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  Semua QR Code Meja
                </h2>
                <p className="text-sm text-neutral-500">
                  {tables.length} meja &bull; {tables.length - missingQrCount} QR aktif &bull;{" "}
                  {missingQrCount} belum digenerate
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {missingQrCount > 0 && (
                  <button
                    onClick={() => void handleBulkGenerateQr("missing")}
                    disabled={generatingAll}
                    className="flex items-center gap-1.5 rounded-xl bg-[#2D5016] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {generatingAll ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                    Generate QR Kosong ({missingQrCount})
                  </button>
                )}
                <button
                  onClick={() => void handleBulkGenerateQr("all")}
                  disabled={generatingAll || tables.length === 0}
                  className="flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-bold hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  <RefreshCcw className="h-3.5 w-3.5" />
                  Generate Ulang Semua
                </button>
                <button
                  onClick={() => printTableQrs(tables, "all-qr-svg-")}
                  disabled={tables.length === 0}
                  className="flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-bold hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak Semua QR
                </button>
                <button
                  onClick={() => setAllQrOpen(false)}
                  className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-5">
              {tables.length === 0 ? (
                <div className="py-12 text-center text-sm text-neutral-500">
                  Belum ada data meja. Silakan tambah meja terlebih dahulu.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tables.map((table) => {
                    const qrReady = hasActiveQr(table);
                    const isGenerating = generatingTableId === table.id;

                    return (
                      <div
                        key={table.id}
                        className="flex flex-col items-center rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 text-center dark:border-neutral-800 dark:bg-neutral-900/50"
                      >
                        <div className="mb-3 flex w-full items-center justify-between">
                          <div className="text-left">
                            <p className="font-bold text-neutral-900 dark:text-white">
                              Meja {table.number}
                            </p>
                            <p className="text-xs text-neutral-500">{table.capacity} orang</p>
                          </div>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold",
                              qrReady
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                            )}
                          >
                            {qrReady ? "QR Aktif" : "Belum Digenerate"}
                          </span>
                        </div>

                        <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-neutral-200 bg-white p-2 shadow-sm dark:border-neutral-700">
                          {table.qrCodeUrl ? (
                            <TableQrSvg
                              id={`all-qr-svg-${table.id}`}
                              value={table.qrCodeUrl}
                              size={156}
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-neutral-400">
                              <QrCode className="h-12 w-12 opacity-40" />
                              <span className="text-xs">Belum ada QR</span>
                            </div>
                          )}
                        </div>

                        <p className="mt-2 line-clamp-2 w-full break-all text-[11px] text-neutral-500">
                          {table.qrCodeUrl ?? "Klik Generate untuk membuat link & QR"}
                        </p>

                        <div className="mt-3 grid w-full grid-cols-2 gap-2">
                          <button
                            onClick={() => void handleRegenerateQr(table, false)}
                            disabled={isGenerating}
                            className={cn(
                              "flex items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-bold disabled:opacity-50",
                              qrReady
                                ? "border-neutral-200 bg-white hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-950"
                                : "border-[#2D5016] bg-[#2D5016] text-white"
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
                            onClick={() => copyQrUrl(table)}
                            disabled={!table.qrCodeUrl}
                            className="flex items-center justify-center gap-1 rounded-lg border border-neutral-200 bg-white py-1.5 text-xs font-bold hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Salin
                          </button>
                          <button
                            onClick={() =>
                              downloadTableQrPng(`all-qr-svg-${table.id}`, table.number)
                            }
                            disabled={!table.qrCodeUrl}
                            className="flex items-center justify-center gap-1 rounded-lg border border-neutral-200 bg-white py-1.5 text-xs font-bold hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-950"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Unduh PNG
                          </button>
                          {table.qrCodeUrl ? (
                            <Link
                              href={table.qrCodeUrl}
                              target="_blank"
                              className="flex items-center justify-center gap-1 rounded-lg border border-neutral-200 bg-white py-1.5 text-xs font-bold text-[#2D5016] hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-950"
                            >
                              Buka <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <span className="flex items-center justify-center rounded-lg border border-neutral-200 bg-neutral-100 py-1.5 text-xs text-neutral-400 dark:border-neutral-800 dark:bg-neutral-900">
                              Belum aktif
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {orderDetailPreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 print:hidden">
          <div className="mx-auto my-10 max-w-lg rounded-xl bg-white shadow-xl dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-neutral-800">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  Detail Pesanan {orderDetailPreview.orderNumber}
                </h2>
                <p className="text-sm text-neutral-500">
                  {new Date(orderDetailPreview.createdAt).toLocaleString("id-ID")}
                </p>
              </div>
              <button
                onClick={() => setOrderDetailPreview(null)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 p-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-neutral-500">Nama Pelanggan</p>
                  <p className="font-bold text-neutral-900 dark:text-white">
                    {orderDetailPreview.customerName}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-500">Status</p>
                  <p className="font-bold text-neutral-900 dark:text-white">
                    {orderDetailPreview.status}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-500">Pax / Catatan</p>
                  <p className="font-bold text-neutral-900 dark:text-white">
                    {orderDetailPreview.notes || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-500">Total Tagihan</p>
                  <p className="font-bold text-[#2D5016]">
                    {formatPrice(orderDetailPreview.totalAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-2 border-t border-neutral-100 pt-4 dark:border-neutral-800">
                <h3 className="mb-3 text-sm font-bold text-neutral-900 dark:text-white">
                  Daftar Menu
                </h3>
                <div className="grid gap-2">
                  {orderDetailPreview.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <div className="flex gap-2">
                        <span className="font-bold text-neutral-900 dark:text-white">
                          {item.quantity}x
                        </span>
                        <span className="text-neutral-700 dark:text-neutral-300">
                          {item.productName}
                          {item.notes && (
                            <span className="mt-0.5 block text-xs font-medium text-amber-600">
                              Catatan: {item.notes}
                            </span>
                          )}
                        </span>
                      </div>
                      <span className="font-bold text-neutral-900 dark:text-white">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
