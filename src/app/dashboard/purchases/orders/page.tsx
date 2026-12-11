import React from "react";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";

export default function PurchaseOrdersPage() {
  return <InvoiceEditorClient invoiceType="purchase_order" />;
}
