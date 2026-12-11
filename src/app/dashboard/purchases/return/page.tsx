import React from "react";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";

export default function PurchaseReturnPage() {
  return <InvoiceEditorClient invoiceType="purchase_return" />;
}
