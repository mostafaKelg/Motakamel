"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Printer, Search } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  PURCHASES_TABS,
  SALES_TABS,
} from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { Contact, Invoice, InvoiceType } from "@/types/database";

const TYPE_LABELS: Record<InvoiceType, string> = {
  sale: "فاتورة مبيعات",
  sale_return: "مرتجع مبيعات",
  quote: "عرض سعر",
  purchase: "فاتورة مشتريات",
  purchase_return: "مرتجع مشتريات",
  purchase_order: "إذن شراء",
};

export function InvoiceListClient({ side }: { side: "sales" | "purchases" }) {
  const { company } = useCompany();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contactMap, setContactMap] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const isSales = side === "sales";

  useEffect(() => {
    if (!company) return;
    let active = true;
    const types: InvoiceType[] = isSales
      ? ["sale", "sale_return", "quote"]
      : ["purchase", "purchase_return", "purchase_order"];

    const supabase = createClient();
    Promise.all([
      supabase
        .from("invoices")
        .select("*")
        .eq("company_id", company.id)
        .in("invoice_type", types)
        .order("created_at", { ascending: false }),
      supabase
        .from("contacts")
        .select("id, name")
        .eq("company_id", company.id),
    ]).then(([invRes, contactRes]) => {
      if (!active) return;
      if (invRes.data) setInvoices(invRes.data as Invoice[]);
      if (contactRes.data) {
        setContactMap(
          Object.fromEntries(
            (contactRes.data as Pick<Contact, "id" | "name">[]).map((c) => [
              c.id,
              c.name,
            ])
          )
        );
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [company, isSales]);

  const filtered = invoices.filter((inv) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const cName = inv.contact_id ? contactMap[inv.contact_id] ?? "" : "";
    return (
      inv.invoice_no.toLowerCase().includes(q) ||
      cName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={isSales ? "سجل المبيعات وعروض الأسعار" : "سجل المشتريات وأذون الشراء"}
        description="مراجعة وتعديل وطباعة الفواتير والمرتجعات"
        actions={
          <Link href={isSales ? "/dashboard/sales/new" : "/dashboard/purchases/new"}>
            <Button size="sm">
              <Plus className="h-4 w-4" />
              {isSales ? "فاتورة مبيعات جديدة" : "فاتورة مشتريات جديدة"}
            </Button>
          </Link>
        }
      />

      <TabStrip tabs={isSales ? SALES_TABS : PURCHASES_TABS} />

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="بحث برقم الفاتورة أو اسم الجهة..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9"
            />
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-right text-sm">
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرقم</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النوع</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">التاريخ</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">{isSales ? "العميل" : "المورد"}</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الإجمالي</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المتبقي</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      جاري التحميل...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      لا توجد مستندات مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  filtered.map((inv) => (
                    <tr key={inv.id} className="hover:bg-muted/20">
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono text-xs font-bold tabular-nums">
                        {inv.invoice_no}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Badge variant="secondary">
                          {TYPE_LABELS[inv.invoice_type]}
                        </Badge>
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs tabular-nums">
                        {inv.invoice_date}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-medium">
                        {inv.contact_id
                          ? contactMap[inv.contact_id] ?? "—"
                          : "نقدي مباشر"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                        {formatNumber(inv.total_amount, 2)} ج.م
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs tabular-nums">
                        {formatNumber(inv.remaining_amount, 2)} ج.م
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <div className="flex items-center gap-1">
                          <Link href={`/dashboard/invoices/${inv.id}`}>
                            <Button type="button" variant="ghost" size="sm">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          <Link href={`/dashboard/invoices/${inv.id}/print`}>
                            <Button type="button" variant="ghost" size="sm">
                              <Printer className="h-3.5 w-3.5 text-primary" />
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
