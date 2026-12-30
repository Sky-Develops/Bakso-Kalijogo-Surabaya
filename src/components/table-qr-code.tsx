"use client";

import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { DiningTable } from "@/types";

interface TableQrSvgProps {
  id?: string;
  value: string;
  size?: number;
  className?: string;
}

export function TableQrSvg({
  id,
  value,
  size = 120,
  className,
}: TableQrSvgProps) {
  return (
    <QRCodeSVG
      id={id}
      value={value}
      size={size}
      level="M"
      marginSize={2}
      bgColor="#ffffff"
      fgColor="#111827"
      className={className}
    />
  );
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function downloadTableQrPng(svgElementId: string, tableNumber: number) {
  const svg = document.getElementById(svgElementId);
  if (!svg) {
    toast.error("QR code belum siap diunduh.");
    return;
  }

  const serializer = new XMLSerializer();
  const svgSource = serializer.serializeToString(svg);
  const svgBlob = new Blob([svgSource], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new window.Image();

  img.onload = () => {
    const width = 560;
    const height = 660;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      URL.revokeObjectURL(svgUrl);
      toast.error("Gagal memproses gambar QR.");
      return;
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#2D5016";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`MEJA ${tableNumber}`, width / 2, 56);

    ctx.fillStyle = "#6b7280";
    ctx.font = "16px sans-serif";
    ctx.fillText("Scan QR untuk memesan menu", width / 2, 86);

    ctx.drawImage(img, 50, 108, 460, 460);

    ctx.fillStyle = "#374151";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("Bakso Kalijogo Surabaya", width / 2, 616);

    URL.revokeObjectURL(svgUrl);

    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error("Gagal membuat file PNG.");
        return;
      }
      const pngUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `qr-meja-${tableNumber}.png`;
      link.click();
      URL.revokeObjectURL(pngUrl);
      toast.success(`QR Meja ${tableNumber} diunduh.`);
    }, "image/png");
  };

  img.onerror = () => {
    URL.revokeObjectURL(svgUrl);
    toast.error("Gagal merender gambar QR.");
  };

  img.src = svgUrl;
}

export function printTableQrs(tables: DiningTable[], svgIdPrefix: string) {
  const readyTables = tables.filter((table) => Boolean(table.qrCodeUrl));

  if (readyTables.length === 0) {
    toast.error("Belum ada QR meja yang dibuat. Klik Generate QR terlebih dahulu.");
    return;
  }

  const cardsHtml = readyTables
    .map((table) => {
      const svgEl = document.getElementById(`${svgIdPrefix}${table.id}`);
      const svgHtml = svgEl ? svgEl.outerHTML : "";
      const urlText = escapeHtml(table.qrCodeUrl ?? "");

      return `
        <div class="card">
          <div class="brand">BAKSO KALIJOGO SURABAYA</div>
          <h2>MEJA ${table.number}</h2>
          <p class="subtitle">Kapasitas ${table.capacity} orang &bull; Scan untuk memesan</p>
          <div class="qr">${svgHtml}</div>
          <p class="url">${urlText}</p>
        </div>
      `;
    })
    .join("");

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    toast.error("Pop-up diblokir browser. Izinkan pop-up atau gunakan cetak halaman.");
    window.print();
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Cetak QR Code Meja - Bakso Kalijogo</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: system-ui, -apple-system, sans-serif;
            margin: 0;
            padding: 24px;
            background: #f5f5f5;
            color: #111827;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
            gap: 16px;
            max-width: 980px;
            margin: 0 auto;
          }
          .card {
            background: #ffffff;
            border: 2px dashed #d1d5db;
            border-radius: 16px;
            padding: 20px 16px;
            text-align: center;
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .brand {
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.08em;
            color: #2D5016;
            margin-bottom: 6px;
          }
          h2 {
            margin: 0;
            font-size: 24px;
            font-weight: 800;
          }
          .subtitle {
            margin: 6px 0 14px;
            font-size: 12px;
            color: #6b7280;
          }
          .qr {
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 0 auto 12px;
          }
          .qr svg {
            width: 170px;
            height: 170px;
          }
          .url {
            margin: 0;
            font-size: 10px;
            color: #6b7280;
            word-break: break-all;
          }
          @media print {
            body { background: #ffffff; padding: 12px; }
          }
        </style>
      </head>
      <body>
        <div class="grid">${cardsHtml}</div>
      </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => {
    printWindow.print();
  }, 300);
}
