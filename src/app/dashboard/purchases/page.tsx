import React from "react";
import { InvoiceListClient } from "@/components/dashboard/invoice-list-client";

export default function PurchasesListPage() {
  return <InvoiceListClient side="purchases" />;
}
