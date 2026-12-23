"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Every string arrives already formatted for print. */
export interface LoadsPdfProps {
  fileName: string;
  businessName: string;
  /** Address, phone and email. Empty ones are skipped. */
  contactLines: string[];
  periodLabel: string;
  /** Null when the label already is the date range. */
  dateRange: string | null;
  filterLines: string[];
  canceledNote: string | null;
  /** Date, load, lumber company, route, hauling company, status, pay. */
  rows: string[][];
  totalLabel: string;
  total: string;
}

async function savePdf(pdf: LoadsPdfProps) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  // Landscape, so a route fits on one line.
  const doc = new jsPDF({ orientation: "landscape" });
  const margin = 15;
  const width = doc.internal.pageSize.getWidth() - margin * 2;

  let y = 15;
  function write(text: string, size = 10, style: "normal" | "bold" = "normal") {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, width) as string[];
    doc.text(lines, margin, y);
    y += lines.length * size * 0.5;
  }

  write(pdf.businessName, 18, "bold");
  for (const line of pdf.contactLines) {
    if (line) write(line);
  }
  y += 5;
  write("Lumber Loads", 14, "bold");
  write(pdf.periodLabel, 11);
  if (pdf.dateRange) write(pdf.dateRange);
  for (const line of pdf.filterLines) write(line);
  if (pdf.canceledNote) write(pdf.canceledNote);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Date", "Load", "Lumber Company", "Route", "Hauling Company", "Status", "Pay"]],
    body: pdf.rows,
    foot: [
      [
        { content: pdf.totalLabel, colSpan: 6, styles: { halign: "right" } },
        { content: pdf.total, styles: { halign: "right" } },
      ],
    ],
    showFoot: "lastPage",
    rowPageBreak: "avoid",
    theme: "grid",
    headStyles: { fillColor: [30, 30, 30], textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [235, 235, 235], textColor: 20, fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 27 },
      1: { cellWidth: 38 },
      2: { cellWidth: 46 },
      3: { cellWidth: 56 },
      4: { cellWidth: 46 },
      5: { cellWidth: 22 },
      6: { cellWidth: 32, halign: "right" },
    },
  });

  doc.save(pdf.fileName);
}

export function ExportLoadsPdfButton(props: LoadsPdfProps) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      await savePdf(props);
    } catch {
      toast.error("Could not export the PDF. Please try again.");
    }
    setIsExporting(false);
  }

  return (
    <Button variant="outline" onClick={() => void handleExport()} disabled={isExporting || props.rows.length === 0}>
      {isExporting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileDown className="h-4 w-4 mr-1" />}
      {isExporting ? "Exporting..." : "Export PDF"}
    </Button>
  );
}
