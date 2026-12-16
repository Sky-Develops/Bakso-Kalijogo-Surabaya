"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Camera,
  CheckCircle,
  ChevronDown,
  Eye,
  Loader2,
  Printer,
  RotateCcw,
  Trash2,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { fetchOrders, updateOrder } from "@/lib/order-api";
import { formatPrice, formatDate } from "@/lib/mock-data";
import { createClient } from "@/utils/supabase/client";
import { useSettingsStore } from "@/store/settings-store";
import { useAdminRole } from "@/hooks/use-admin-role";
import { can } from "@/lib/permissions";
import { toUserMessage } from "@/lib/supabase-errors";
import { SearchInput } from "@/components/search-input";
import { DeliveryProofDialog } from "@/components/delivery-proof-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Order, OrderStatus, PaymentStatus } from "@/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

type StatusFilter = OrderStatus | "ALL";
type DriverDraft = { driverName: string; driverPhone: string };
type ConfirmActionState =
  | { type: "cancel"; order: Order }
  | { type: "delete"; order: Order }
  | null;

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: "ALL", label: "Semua" },
  { id: "PENDING", label: "Baru" },
  { id: "CONFIRMED", label: "Dikonfirmasi" },
  { id: "PREPARING", label: "Dimasak" },
  { id: "DELIVERING", label: "Diantar" },
  { id: "DELIVERED", label: "Selesai" },
  { id: "CANCELLED", label: "Batal" },
];

const STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  PREPARING: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  DELIVERING: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  DELIVERED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Baru Masuk",
  CONFIRMED: "Dikonfirmasi",
  PREPARING: "Dimasak",
  DELIVERING: "Diantar",
  DELIVERED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Belum Dibayar",
  PAID: "Sudah Dibayar",
  REFUNDED: "Refund",
};

const ACTIVE_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "DELIVERING",
];

const DAPUR_ALLOWED_STATUSES: OrderStatus[] = [
  "PREPARING",
  "DELIVERING",
  "DELIVERED",
];

export default function AdminOrdersPage() {
  const { role } = useAdminRole();
  const canDelete = can(role, "orders.delete");
  const canEditPayment = can(role, "orders.edit_payment");
  const canUploadProof = can(role, "orders.delivery_proof");
  const isDapur = role === "DAPUR";

  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [showArchive, setShowArchive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [driverDrafts, setDriverDrafts] = useState<Record<string, DriverDraft>>({});

  const [proofTargetOrder, setProofTargetOrder] = useState<Order | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [signedProofUrl, setSignedProofUrl] = useState<string | null>(null);
  const [loadingProofUrl, setLoadingProofUrl] = useState(false);

  const router = useRouter();
  const { settings, loadSettings } = useSettingsStore();

  const handleOrderClick = (order: Order) => {
    if (order.deletedAt) return;
    if (ACTIVE_STATUSES.includes(order.status) && can(role, "cashier")) {
      router.push(`/admin/cashier?orderId=${order.id}`);
    } else {
      setDetailOrder(order);
    }
  };

  const syncDriverDrafts = useCallback((nextOrders: Order[]) => {
    setDriverDrafts((current) => {
      const next = { ...current };
      nextOrders.forEach((order) => {
        if (!next[order.id]) {
          next[order.id] = {
            driverName: order.driverName ?? "",
            driverPhone: order.driverPhone ?? "",
          };
        }
      });
      return next;
    });
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const result = await fetchOrders(undefined, {
        includeDeleted: showArchive && canDelete,
      });
      setOrders(result.orders);
      syncDriverDrafts(result.orders);
    } catch (error) {
      toast.error(toUserMessage(error, role));
    } finally {
      setLoading(false);
    }
  }, [canDelete, role, showArchive, syncDriverDrafts]);

  useEffect(() => {
    if (!settings) void loadSettings();
    void loadOrders();
  }, [loadOrders, settings, loadSettings]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("admin-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        void loadOrders()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_items" },
        () => void loadOrders()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  useEffect(() => {
    if (!detailOrder?.deliveryProofPath) {
      setSignedProofUrl(null);
      return;
    }

    let active = true;
    setLoadingProofUrl(true);
    const supabase = createClient();

    supabase.storage
      .from("delivery-proofs")
      .createSignedUrl(detailOrder.deliveryProofPath, 3600)
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.signedUrl) {
          setSignedProofUrl(null);
        } else {
          setSignedProofUrl(data.signedUrl);
        }
      })
      .finally(() => {
        if (active) setLoadingProofUrl(false);
      });

    return () => {
      active = false;
    };
  }, [detailOrder]);

  const activeOrders = useMemo(
    () => orders.filter((order) => !order.deletedAt),
    [orders]
  );

  const visibleBaseOrders = useMemo(() => {
    return showArchive ? orders : activeOrders;
  }, [activeOrders, orders, showArchive]);

  const filteredOrders = useMemo(() => {
    const keyword = search.toLowerCase();
    return visibleBaseOrders.filter((order) => {
      const matchStatus = filter === "ALL" || order.status === filter;
      const matchSearch =
        order.orderNumber.toLowerCase().includes(keyword) ||
        order.customerName.toLowerCase().includes(keyword) ||
        order.customerPhone.toLowerCase().includes(keyword);
      return matchStatus && matchSearch;
    });
  }, [filter, search, visibleBaseOrders]);

  const saveOrderUpdate = async (
    orderId: string,
    payload: Parameters<typeof updateOrder>[1],
    successMessage: string
  ) => {
    setSavingId(orderId);
    try {
      const result = await updateOrder(orderId, payload);
      setOrders((current) =>
        current.map((order) => (order.id === orderId ? result.order : order))
      );
      toast.success(successMessage);
    } catch (error) {
      toast.error(toUserMessage(error, role));
    } finally {
      setSavingId(null);
    }
  };

  const handleStatusChange = (order: Order, newStatus: OrderStatus) => {
    if (
      order.orderType === "ONLINE" &&
      newStatus === "DELIVERED" &&
      !order.deliveryProofPath &&
      canUploadProof
    ) {
      setProofTargetOrder(order);
      return;
    }

    if (newStatus === "CANCELLED") {
      setConfirmAction({ type: "cancel", order });
      return;
    }

    void saveOrderUpdate(order.id, { status: newStatus }, "Status pesanan diperbarui.");
  };

  const handlePaymentChange = (orderId: string, paymentStatus: PaymentStatus) => {
    void saveOrderUpdate(orderId, { paymentStatus }, "Status pembayaran diperbarui.");
  };

  const handleQuickConfirm = (order: Order) => {
    const flow: OrderStatus[] = [
      "PENDING",
      "CONFIRMED",
      "PREPARING",
      "DELIVERING",
      "DELIVERED",
    ];
    const currentIdx = flow.indexOf(order.status);

    if (currentIdx >= 0 && currentIdx < flow.length - 1) {
      const nextStatus = flow[currentIdx + 1];
      handleStatusChange(order, nextStatus);
    } else {
      toast.info("Pesanan sudah selesai atau dibatalkan.");
    }
  };

  const handleDriverDraft = (orderId: string, field: keyof DriverDraft, value: string) => {
    setDriverDrafts((current) => ({
      ...current,
      [orderId]: {
        driverName: current[orderId]?.driverName ?? "",
        driverPhone: current[orderId]?.driverPhone ?? "",
        [field]: value,
      },
    }));
  };

  const handleDriverSave = (order: Order) => {
    const draft = driverDrafts[order.id] ?? { driverName: "", driverPhone: "" };
    void saveOrderUpdate(
      order.id,
      {
        driverName: draft.driverName.trim() || null,
        driverPhone: draft.driverPhone.replace(/\D/g, "") || null,
      },
      "Data driver diperbarui."
    );
  };

  const handleConfirmDialogAction = async () => {
    if (!confirmAction) return;
    const { type, order } = confirmAction;
    setConfirmAction(null);

    if (type === "cancel") {
      const snapshot = orders;
      setOrders((curr) =>
        curr.map((o) => (o.id === order.id ? { ...o, status: "CANCELLED" } : o))
      );
      setSavingId(order.id);
      try {
        const res = await updateOrder(order.id, { status: "CANCELLED" });
        setOrders((curr) =>
          curr.map((o) => (o.id === order.id ? res.order : o))
        );
        toast.success("Pesanan dibatalkan dan stok dikembalikan.");
      } catch (err) {
        setOrders(snapshot);
        toast.error(toUserMessage(err, role));
      } finally {
        setSavingId(null);
      }
      return;
    }

    if (type === "delete") {
      const snapshot = orders;
      const nowIso = new Date().toISOString();
      if (showArchive) {
        setOrders((curr) =>
          curr.map((o) => (o.id === order.id ? { ...o, deletedAt: nowIso } : o))
        );
      } else {
        setOrders((curr) => curr.filter((o) => o.id !== order.id));
      }
      setSavingId(order.id);
      try {
        const res = await updateOrder(order.id, { deletedAt: nowIso });
        if (showArchive) {
          setOrders((curr) =>
            curr.map((o) => (o.id === order.id ? res.order : o))
          );
        }
        toast.success("Pesanan dihapus dari daftar dan laporan.");
      } catch (err) {
        setOrders(snapshot);
        toast.error(toUserMessage(err, role));
      } finally {
        setSavingId(null);
      }
    }
  };

  const handleRestoreOrder = async (order: Order) => {
    const snapshot = orders;
    setOrders((curr) =>
      curr.map((o) => (o.id === order.id ? { ...o, deletedAt: null } : o))
    );
    setSavingId(order.id);
    try {
      const res = await updateOrder(order.id, { deletedAt: null });
      setOrders((curr) => curr.map((o) => (o.id === order.id ? res.order : o)));
      toast.success(`Pesanan ${order.orderNumber} berhasil dipulihkan.`);
    } catch (err) {
      setOrders(snapshot);
      toast.error(toUserMessage(err, role));
    } finally {
      setSavingId(null);
    }
  };

  const printReceipt = (order: Order) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const t = settings?.printTemplate;
    const paperWidth = t?.paperSize === "80mm" ? "300px" : "200px";
    const charWidth = t?.paperSize === "80mm" ? 42 : 28;
    const divChar = t?.dividerChar ?? "-";
    const divider = divChar.repeat(charWidth);

    const headerLines = (t?.header ?? "BAKSO KALIJOGO\nJl. Kalijogo No.12").split("\n");
    const headerHtml =
      t?.showLogo ?? true
        ? `<div style="text-align:center;margin-bottom:8px;">
          <div style="font-size:15px;font-weight:bold;letter-spacing:1px;">${headerLines[0] ?? ""}</div>
          ${headerLines
            .slice(1)
            .map((l) => `<div style="font-size:11px;color:#555;">${l}</div>`)
            .join("")}
        </div>`
        : "";

    const subHdr = t?.subHeader;
    const subHeaderHtml = subHdr
      ? `<div style="text-align:center;font-size:10px;font-weight:600;letter-spacing:1px;color:#666;margin-bottom:4px;">${subHdr}</div>`
      : "";

    const infoRows = [
      t?.showOrderNumber
        ? `<div class="row"><span>No. Order</span><span>${order.orderNumber}</span></div>`
        : "",
      t?.showDate
        ? `<div class="row"><span>Tanggal</span><span>${formatDate(order.createdAt)}</span></div>`
        : "",
      t?.showCashier ? `<div class="row"><span>Kasir</span><span>Admin</span></div>` : "",
      t?.showCustomer
        ? `<div class="row"><span>Pelanggan</span><span>${order.customerName}</span></div>`
        : "",
      t?.showTableNumber && order.orderType === "DINE_IN"
        ? `<div class="row"><span>Meja</span><span>${order.tableNumber ?? "-"}</span></div>`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const itemsHtml = order.items
      .map(
        (item) => `
      <div style="font-size:12px;font-weight:600;margin-bottom:1px;">${item.productName}</div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#444;margin-bottom:${
        t?.showItemNotes && item.notes ? "0" : "6px"
      };">
        <span>${item.quantity} x ${formatPrice(item.price)}</span>
        <span>${formatPrice(item.price * item.quantity)}</span>
      </div>
      ${
        t?.showItemNotes && item.notes
          ? `<div style="font-size:10px;color:#888;font-style:italic;margin-bottom:6px;padding-left:8px;">*${item.notes}</div>`
          : ""
      }
    `
      )
      .join("");

    const totalsHtml = [
      t?.showSubtotal ?? true
        ? `<div class="row"><span>Subtotal</span><span>${formatPrice(order.subtotal)}</span></div>`
        : "",
      t?.showServiceFee ?? true
        ? `<div class="row"><span>Biaya Layanan</span><span>${formatPrice(order.serviceFee)}</span></div>`
        : "",
      (t?.showShippingFee ?? true) && order.shippingFee > 0
        ? `<div class="row"><span>Ongkos Kirim</span><span>${formatPrice(order.shippingFee)}</span></div>`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const footerLines = (t?.footer ?? "Terima Kasih\nSelamat Menikmati").split("\n");
    const footerHtml = `<div style="text-align:center;margin-top:10px;">
      <div style="font-size:12px;font-weight:bold;">${footerLines[0] ?? ""}</div>
      ${footerLines
        .slice(1)
        .map((l) => `<div style="font-size:10px;color:#666;">${l}</div>`)
        .join("")}
    </div>`;

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Struk ${order.orderNumber}</title>
          <style>
            @page { margin: 0; }
            body { font-family: monospace; width: ${paperWidth}; margin: 0 auto; padding: 12px; color: black; }
            .divider { font-size: 9px; color: #aaa; letter-spacing: -1px; overflow: hidden; white-space: nowrap; margin: 6px 0; }
            .row { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px; }
            .total-row { display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; margin-top: 6px; border-top: 1px dashed #000; padding-top: 4px; }
          </style>
        </head>
        <body>
          ${headerHtml}
          ${subHeaderHtml}
          <div class="divider">${divider}</div>
          ${infoRows}
          <div class="divider">${divider}</div>
          ${itemsHtml}
          <div class="divider">${divider}</div>
          ${totalsHtml}
          <div class="total-row"><span>TOTAL</span><span>${formatPrice(order.totalAmount)}</span></div>
          <div class="row" style="margin-top:4px;"><span>Pembayaran</span><span>${order.paymentMethod}</span></div>
          <div class="divider">${divider}</div>
          ${footerHtml}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  const renderActionButtons = (order: Order, mobile = false) => {
    const isArchived = !!order.deletedAt;
    const isActiveStatus = ACTIVE_STATUSES.includes(order.status);
    const isTerminalStatus =
      order.status === "CANCELLED" || order.status === "DELIVERED";
    const paidBlockedForAdmin =
      order.paymentStatus === "PAID" && role !== "OWNER";

    if (isArchived) {
      return (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailOrder(order);
            }}
            title="Detail pesanan"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 transition-colors hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
          >
            <Eye className="h-4 w-4" />
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleRestoreOrder(order);
              }}
              disabled={savingId === order.id}
              title="Pulihkan pesanan"
              className="flex h-9 items-center gap-1 rounded-lg bg-[#2D5016] px-3 text-xs font-bold text-white transition hover:bg-[#2D5016]/90 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Pulihkan
            </button>
          )}
        </div>
      );
    }

    const canQuickAdvance =
      isActiveStatus &&
      (!isDapur || order.status === "CONFIRMED" || order.status === "PREPARING" || order.status === "DELIVERING");

    return (
      <div className={cn("flex items-center gap-1.5", mobile ? "pt-1" : "justify-end")}>
        {canQuickAdvance && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleQuickConfirm(order);
            }}
            disabled={savingId === order.id}
            title="Proses ke status berikutnya"
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2D5016]/10 text-xs font-bold text-[#2D5016] transition-colors hover:bg-[#2D5016]/20 disabled:opacity-50",
              mobile ? "flex-1 bg-[#2D5016] text-white hover:bg-[#2D5016]/90" : "w-9"
            )}
          >
            {order.orderType === "ONLINE" &&
            order.status === "DELIVERING" &&
            canUploadProof ? (
              <Camera className="h-4 w-4" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            {mobile && (
              <span>
                {order.orderType === "ONLINE" &&
                order.status === "DELIVERING" &&
                canUploadProof
                  ? "Selesai (Foto)"
                  : "Proses Lanjut"}
              </span>
            )}
          </button>
        )}

        {isActiveStatus && !isDapur && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfirmAction({ type: "cancel", order });
            }}
            disabled={savingId === order.id}
            title="Batalkan pesanan"
            aria-label="Batalkan pesanan"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-red-900/15 dark:text-red-400"
          >
            <XCircle className="h-4 w-4" />
          </button>
        )}

        {isTerminalStatus && canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfirmAction({ type: "delete", order });
            }}
            disabled={savingId === order.id || paidBlockedForAdmin}
            title={
              paidBlockedForAdmin
                ? "Pesanan sudah dibayar hanya dapat dihapus oleh OWNER"
                : "Hapus pesanan"
            }
            aria-label="Hapus pesanan"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-red-900/15 dark:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDetailOrder(order);
          }}
          title="Lihat detail"
          aria-label="Lihat detail"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 transition-colors hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
        >
          <Eye className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            printReceipt(order);
          }}
          title="Print Struk"
          aria-label="Print Struk"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 transition-colors hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-400"
        >
          <Printer className="h-4 w-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="flex min-h-[calc(100vh-6rem)] flex-col gap-4 overflow-x-hidden">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manajemen Pesanan</h1>
          <p className="mt-1 text-neutral-500 dark:text-neutral-400">
            {activeOrders.length} pesanan aktif -{" "}
            {activeOrders.filter((order) => order.status === "PENDING").length} menunggu proses
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {canDelete && (
            <button
              type="button"
              onClick={() => setShowArchive((v) => !v)}
              className={cn(
                "flex h-10 items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors",
                showArchive
                  ? "border-[#2D5016] bg-[#2D5016]/10 text-[#2D5016]"
                  : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
              )}
            >
              <Archive className="h-4 w-4" />
              {showArchive ? "Sembunyikan arsip" : "Tampilkan arsip"}
            </button>
          )}
          <SearchInput
            wrapperClassName="w-full sm:w-80"
            placeholder="Cari ID, nama, atau WhatsApp..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="rounded-xl border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.id === "ALL"
              ? visibleBaseOrders.length
              : visibleBaseOrders.filter((order) => order.status === tab.id).length;

          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                filter === tab.id
                  ? "bg-[#2D5016] text-white shadow-sm"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              )}
            >
              {tab.label}
              {count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    filter === tab.id
                      ? "bg-white/20"
                      : "bg-neutral-200 dark:bg-neutral-700"
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#2D5016]" />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 pb-4 md:hidden">
            {filteredOrders.map((order) => {
              const draft = driverDrafts[order.id] ?? {
                driverName: "",
                driverPhone: "",
              };

              return (
                <div
                  key={order.id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("button, select, input")) return;
                    handleOrderClick(order);
                  }}
                  className={cn(
                    "space-y-3 rounded-xl border bg-white p-4 cursor-pointer transition-colors hover:border-[#2D5016] dark:bg-neutral-950",
                    order.deletedAt
                      ? "border-amber-300 bg-amber-50/40 dark:border-amber-900/40"
                      : "border-neutral-200 dark:border-neutral-800"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-bold text-neutral-900 dark:text-white">
                          {order.orderNumber}
                        </p>
                        {order.deletedAt && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Arsip
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                        STATUS_COLORS[order.status]
                      )}
                    >
                      {STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-neutral-900 dark:text-white">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-neutral-500">{order.customerPhone}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-neutral-900 dark:text-white">
                        {formatPrice(order.totalAmount)}
                      </p>
                      <p className="text-xs text-neutral-400">
                        {PAYMENT_LABELS[order.paymentStatus ?? "UNPAID"]}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                    {order.items.slice(0, 3).map((item) => (
                      <p key={item.id}>
                        {item.quantity}x {item.productName}
                      </p>
                    ))}
                    {order.items.length > 3 && (
                      <p>+{order.items.length - 3} item lainnya</p>
                    )}
                  </div>

                  {order.orderType === "ONLINE" && !isDapur && !order.deletedAt && (
                    <div className="grid gap-2 rounded-xl bg-neutral-50 p-3 dark:bg-neutral-900">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-neutral-500">
                        <Truck className="h-3.5 w-3.5" />
                        Driver Delivery
                      </p>
                      <input
                        value={draft.driverName}
                        onChange={(event) =>
                          handleDriverDraft(order.id, "driverName", event.target.value)
                        }
                        placeholder="Nama driver"
                        className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-950"
                      />
                      <input
                        value={draft.driverPhone}
                        onChange={(event) =>
                          handleDriverDraft(order.id, "driverPhone", event.target.value)
                        }
                        placeholder="Nomor WhatsApp driver"
                        className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-950"
                      />
                      <button
                        type="button"
                        onClick={() => handleDriverSave(order)}
                        disabled={savingId === order.id}
                        className="rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
                      >
                        Simpan Driver
                      </button>
                    </div>
                  )}

                  {renderActionButtons(order, true)}
                </div>
              );
            })}
          </div>

          <div className="hidden flex-1 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 md:flex">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 font-medium text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
                  <tr>
                    <th className="px-5 py-3.5">Pesanan</th>
                    <th className="px-5 py-3.5">Pelanggan</th>
                    <th className="px-5 py-3.5">Item</th>
                    <th className="px-5 py-3.5">Pembayaran</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Driver</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {filteredOrders.map((order) => {
                    const draft = driverDrafts[order.id] ?? {
                      driverName: "",
                      driverPhone: "",
                    };

                    return (
                      <tr
                        key={order.id}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest("button, select, input"))
                            return;
                          handleOrderClick(order);
                        }}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-900/40",
                          order.deletedAt && "bg-amber-50/40 dark:bg-amber-950/10"
                        )}
                      >
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-neutral-900 dark:text-white">
                              {order.orderNumber}
                            </p>
                            {order.deletedAt && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                Arsip
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-neutral-400">
                            {formatDate(order.createdAt)}
                          </p>
                          <span className="mt-1.5 inline-block rounded bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                            {order.orderType === "DINE_IN"
                              ? `Meja ${order.tableNumber ?? "-"}`
                              : order.orderType === "TAKEAWAY"
                              ? "Ambil Sendiri"
                              : "Delivery"}
                          </span>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <p className="font-semibold text-neutral-900 dark:text-white">
                            {order.customerName}
                          </p>
                          <p className="mt-0.5 text-xs text-neutral-500">
                            {order.customerPhone}
                          </p>
                          {order.deliveryAddress && (
                            <p className="mt-1 max-w-[190px] line-clamp-2 text-xs text-neutral-400">
                              {order.deliveryAddress}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <div className="space-y-1">
                            {order.items.map((item) => (
                              <p key={item.id} className="text-xs">
                                <span className="font-semibold text-neutral-900 dark:text-white">
                                  {item.quantity}x
                                </span>{" "}
                                <span className="text-neutral-600 dark:text-neutral-400">
                                  {item.productName}
                                </span>
                                {item.notes && (
                                  <span className="block pl-4 text-neutral-400">
                                    {item.notes}
                                  </span>
                                )}
                              </p>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <p className="font-bold text-neutral-900 dark:text-white">
                            {formatPrice(order.totalAmount)}
                          </p>
                          <p className="mt-0.5 text-xs text-neutral-400">
                            {order.paymentMethod}
                          </p>
                          {canEditPayment && !order.deletedAt ? (
                            <select
                              value={order.paymentStatus ?? "UNPAID"}
                              onChange={(event) =>
                                handlePaymentChange(
                                  order.id,
                                  event.target.value as PaymentStatus
                                )
                              }
                              disabled={savingId === order.id}
                              className="mt-2 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs font-semibold outline-none dark:border-neutral-700 dark:bg-neutral-900"
                            >
                              <option value="UNPAID">Belum Dibayar</option>
                              <option value="PAID">Sudah Dibayar</option>
                              <option value="REFUNDED">Refund</option>
                            </select>
                          ) : (
                            <span className="mt-1 inline-block text-xs font-semibold text-neutral-500">
                              {PAYMENT_LABELS[order.paymentStatus ?? "UNPAID"]}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <div className="relative inline-block">
                            <select
                              value={order.status}
                              onChange={(event) =>
                                handleStatusChange(order, event.target.value as OrderStatus)
                              }
                              disabled={savingId === order.id || !!order.deletedAt}
                              className={cn(
                                "cursor-pointer appearance-none rounded-lg border-0 py-1.5 pl-2.5 pr-7 text-xs font-bold outline-none focus:ring-2 focus:ring-[#2D5016]/30 disabled:opacity-60",
                                STATUS_COLORS[order.status]
                              )}
                            >
                              {(!isDapur || order.status === "PENDING") && (
                                <option value="PENDING">Baru Masuk</option>
                              )}
                              {(!isDapur || order.status === "CONFIRMED") && (
                                <option value="CONFIRMED">Dikonfirmasi</option>
                              )}
                              <option value="PREPARING">Dimasak</option>
                              <option value="DELIVERING">Diantar</option>
                              <option value="DELIVERED">Selesai</option>
                              {(!isDapur || order.status === "CANCELLED") && (
                                <option value="CANCELLED">Dibatalkan</option>
                              )}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2" />
                          </div>
                        </td>
                        <td className="px-5 py-4 align-top">
                          {order.orderType === "ONLINE" && !isDapur && !order.deletedAt ? (
                            <div className="grid w-44 gap-1.5">
                              <input
                                value={draft.driverName}
                                onChange={(event) =>
                                  handleDriverDraft(order.id, "driverName", event.target.value)
                                }
                                placeholder="Nama driver"
                                className="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900"
                              />
                              <input
                                value={draft.driverPhone}
                                onChange={(event) =>
                                  handleDriverDraft(order.id, "driverPhone", event.target.value)
                                }
                                placeholder="WA driver"
                                className="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900"
                              />
                              <button
                                type="button"
                                onClick={() => handleDriverSave(order)}
                                disabled={savingId === order.id}
                                className="rounded-lg bg-neutral-900 px-2 py-1.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
                              >
                                Simpan
                              </button>
                            </div>
                          ) : order.orderType === "ONLINE" ? (
                            <span className="text-xs text-neutral-500">
                              {order.driverName || "Belum ditentukan"}
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-400">Tidak perlu driver</span>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          {renderActionButtons(order, false)}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <p className="font-semibold text-neutral-500">Tidak ada pesanan</p>
                        <p className="mt-1 text-sm text-neutral-400">
                          {search
                            ? "Coba ubah kata kunci pencarian"
                            : "Pesanan baru akan muncul di sini"}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* B1: Dialog Bukti Pengantaran */}
      <DeliveryProofDialog
        order={proofTargetOrder}
        open={!!proofTargetOrder}
        role={role}
        onClose={() => setProofTargetOrder(null)}
        onSuccess={(updated) => {
          setOrders((curr) => curr.map((o) => (o.id === updated.id ? updated : o)));
        }}
      />

      {/* B7: AlertDialog Konfirmasi Batalkan / Hapus */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "cancel"
                ? `Batalkan Pesanan ${confirmAction.order.orderNumber}?`
                : `Hapus Pesanan ${confirmAction?.order.orderNumber}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "cancel"
                ? "Status pesanan akan diubah menjadi Dibatalkan dan stok menu akan dikembalikan otomatis."
                : "Pesanan yang dihapus akan diarsipkan dan hilang dari daftar aktif serta laporan penjualan."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmDialogAction()}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {confirmAction?.type === "cancel" ? "Ya, Batalkan" : "Ya, Hapus Pesanan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Detail Pesanan + Bukti Pengantaran (B1) */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4">
          <div className="mx-auto my-8 max-w-lg rounded-2xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-neutral-800">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  Detail {detailOrder.orderNumber}
                </h2>
                <p className="text-xs text-neutral-500">
                  {formatDate(detailOrder.createdAt)} · {STATUS_LABELS[detailOrder.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-neutral-500">Pelanggan</p>
                  <p className="font-semibold">{detailOrder.customerName}</p>
                  <p className="text-xs text-neutral-400">{detailOrder.customerPhone || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Total & Pembayaran</p>
                  <p className="font-bold text-[#2D5016]">
                    {formatPrice(detailOrder.totalAmount)}
                  </p>
                  <p className="text-xs text-neutral-400">
                    {detailOrder.paymentMethod} ·{" "}
                    {PAYMENT_LABELS[detailOrder.paymentStatus ?? "UNPAID"]}
                  </p>
                </div>
              </div>

              {detailOrder.deliveryAddress && (
                <div>
                  <p className="text-xs text-neutral-500">Alamat Delivery</p>
                  <p className="text-neutral-700 dark:text-neutral-300">
                    {detailOrder.deliveryAddress}
                  </p>
                </div>
              )}

              {detailOrder.deliveredAt && (
                <div>
                  <p className="text-xs text-neutral-500">Waktu Selesai</p>
                  <p className="font-medium">{formatDate(detailOrder.deliveredAt)}</p>
                </div>
              )}

              <div className="border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <p className="mb-2 text-xs font-bold uppercase text-neutral-400">Item</p>
                <div className="space-y-2">
                  {detailOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-2">
                      <span>
                        <strong>{item.quantity}x</strong> {item.productName}
                        {item.notes && (
                          <span className="block text-xs text-neutral-400">{item.notes}</span>
                        )}
                      </span>
                      <span className="font-semibold">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {detailOrder.orderType === "ONLINE" && detailOrder.status === "DELIVERED" && (
                <div className="border-t border-neutral-100 pt-3 dark:border-neutral-800">
                  <p className="mb-2 text-xs font-bold uppercase text-neutral-400">
                    Bukti Pengantaran
                  </p>
                  {loadingProofUrl ? (
                    <div className="flex items-center gap-2 py-4 text-xs text-neutral-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memuat foto bukti...
                    </div>
                  ) : signedProofUrl ? (
                    <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={signedProofUrl}
                        alt={`Bukti pengantaran ${detailOrder.orderNumber}`}
                        className="max-h-72 w-full object-contain bg-neutral-50 dark:bg-neutral-900"
                      />
                    </div>
                  ) : (
                    <p className="rounded-xl bg-neutral-50 p-3 text-xs text-neutral-500 dark:bg-neutral-900">
                      Tidak ada bukti (pesanan lama)
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
