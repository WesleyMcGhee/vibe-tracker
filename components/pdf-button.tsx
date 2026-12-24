"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface PdfButtonProps {
  /** Builds the PDF and saves it. */
  onExport: () => Promise<void>;
  disabled?: boolean;
}

export function PdfButton({ onExport, disabled = false }: PdfButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      await onExport();
    } catch (error) {
      console.error(error);
      toast.error("Could not export the PDF. Please try again.");
    }
    setIsExporting(false);
  }

  return (
    <Button variant="outline" onClick={() => void handleExport()} disabled={isExporting || disabled}>
      {isExporting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileDown className="h-4 w-4 mr-1" />}
      {isExporting ? "Exporting..." : "Export PDF"}
    </Button>
  );
}
