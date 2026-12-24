"use client";

import { PdfButton } from "@/components/pdf-button";
import { formatDate, formatDateRange } from "@/lib/format";
import { entryTotal, periodTotals, riderTotal } from "@/lib/invoice";
import { formatMoney } from "@/lib/money";
import type { Settings } from "@/lib/settings";

interface InvoicePdfProps {
  clientName: string;
  rate: number;
  startDate: Date;
  endDate: Date;
  entries: { date: Date; riders: number; shift: string; extras: number; notes: string | null }[];
  settings: Settings;
}

async function savePdf({ clientName, rate, startDate, endDate, entries, settings }: InvoicePdfProps) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF();
  const left = 15;
  const right = doc.internal.pageSize.getWidth() - 15;

  let y = 15;
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(settings.businessName || "Invoice", left, y);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  y += 7;
  for (const line of [settings.businessAddress, settings.businessPhone, settings.businessEmail]) {
    if (!line) continue;
    doc.text(line, left, y);
    y += 5;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Bill To: ${clientName}`, right, 15, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Period: ${formatDateRange(startDate, endDate)}`, right, 22, { align: "right" });
  doc.text(`Rate: ${formatMoney(rate)}/rider`, right, 28, { align: "right" });

  y = Math.max(y, 40);
  doc.setDrawColor(200, 200, 200);
  doc.line(left, y, right, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    head: [["Date", "Shift", "Riders", "Rider Total", "Extras", "Notes", "Day Total"]],
    body: entries.map((entry) => [
      formatDate(entry.date),
      entry.shift,
      String(entry.riders),
      formatMoney(riderTotal(entry, rate)),
      entry.extras > 0 ? formatMoney(entry.extras) : "—",
      entry.notes || "—",
      formatMoney(entryTotal(entry, rate)),
    ]),
    theme: "grid",
    headStyles: { fillColor: [30, 30, 30], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 27 },
      1: { cellWidth: 14, halign: "center" },
      2: { cellWidth: 18, halign: "center" },
      3: { cellWidth: 22, halign: "right" },
      4: { cellWidth: 20, halign: "right" },
      5: { cellWidth: "auto" },
      6: { cellWidth: 22, halign: "right", fontStyle: "bold" },
    },
    // Runs at the end of each page, so the last call leaves the bottom of the table.
    didDrawPage: ({ cursor }) => {
      if (cursor) y = cursor.y;
    },
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Total Due: ${formatMoney(periodTotals(entries, rate).total)}`, right, y + 8, { align: "right" });

  const [startDay] = formatDate(startDate).split(",");
  doc.save(`${clientName.replace(/\s+/g, "_")}_${startDay}-${formatDate(endDate)}.pdf`);
}

export function ExportPdfButton(props: InvoicePdfProps) {
  return <PdfButton onExport={() => savePdf(props)} />;
}
