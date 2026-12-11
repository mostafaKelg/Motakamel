import React from "react";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";

export default function SaleReturnPage() {
  return <InvoiceEditorClient invoiceType="sale_return" />;
}
