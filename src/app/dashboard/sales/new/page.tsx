import React from "react";
import { InvoiceEditorClient } from "@/components/dashboard/invoice-editor-client";

export default function NewSalePage() {
  return <InvoiceEditorClient invoiceType="sale" />;
}
