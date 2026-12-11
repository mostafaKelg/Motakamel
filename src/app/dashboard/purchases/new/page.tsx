import React from "react";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";

export default function NewPurchasePage() {
  return <InvoiceEditorClient invoiceType="purchase" />;
}
