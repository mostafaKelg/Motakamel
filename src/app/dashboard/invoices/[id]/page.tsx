"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";
import { createClient } from "@/lib/supabase/client";
import type { InvoiceType } from "@/types/database";

export default function EditInvoicePage() {
  const params = useParams<{ id: string }>();
  const [invoiceType, setInvoiceType] = useState<InvoiceType | null>(null);

  useEffect(() => {
    if (!params.id) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("invoices")
      .select("invoice_type")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        if (active && data) {
          setInvoiceType(data.invoice_type as InvoiceType);
        }
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  if (!invoiceType) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        جاري تحميل الفاتورة...
      </div>
    );
  }

  return <InvoiceEditorClient invoiceType={invoiceType} invoiceId={params.id} />;
}
