"use client";

import React, { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";

interface ExcelImportButtonProps {
  templateFileName: string;
  templateHeaders: string[];
  sampleRow: Record<string, string | number>;
  onImportRows: (rows: Record<string, unknown>[]) => Promise<void>;
  label?: string;
}

export function ExcelImportButton({
  templateFileName,
  templateHeaders,
  sampleRow,
  onImportRows,
  label = "استيراد Excel",
}: ExcelImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  function handleDownloadTemplate() {
    const ws = XLSX.utils.json_to_sheet([sampleRow], {
      header: templateHeaders,
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, `${templateFileName}.xlsx`);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) return;
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[firstSheet],
        { defval: "" }
      );
      if (rows.length > 0) {
        await onImportRows(rows);
      }
    } finally {
      setImporting(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleDownloadTemplate}
        title="تحميل نموذج Excel جاهز"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">نموذج</span>
        <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={importing}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        <span>{importing ? "جاري الاستيراد..." : label}</span>
      </Button>
    </div>
  );
}
