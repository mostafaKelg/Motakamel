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

type QuickRange =
  | ""
  | "today"
  | "week"
  | "month"
  | "30d"
  | "year"
  | "lastYear"
  | "12m";

type AmountField = "" | "total" | "paid" | "remaining";
type AmountOperator = "gt" | "lt" | "eq" | "between";

function readAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function buildAmountFilter(
  field: AmountField,
  operator: AmountOperator,
  fromRaw: string,
  toRaw: string
): ((invoice: Invoice) => boolean) | null {
  if (!field) return null;
  const from = readAmount(fromRaw);
  const to = readAmount(toRaw);
  const metric = (invoice: Invoice): number => {
    if (field === "total") return invoice.total_amount;
    if (field === "paid") return invoice.paid_amount;
    return invoice.remaining_amount;
  };

  if (operator === "between") {
    if (from === null || to === null) return null;
    return (invoice) => {
      const value = metric(invoice);
      return value >= from && value <= to;
    };
  }

  if (from === null) return null;

  return (invoice) => {
    const value = metric(invoice);
    if (operator === "gt") return value > from;
    if (operator === "lt") return value < from;
    return value === from;
  };
}

export function InvoiceListClient({ side }: { side: "sales" | "purchases" }) {
  const { company } = useCompany();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contactMap, setContactMap] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [quickRange, setQuickRange] = useState<QuickRange>("");
  const [amountField, setAmountField] = useState<AmountField>("");
  const [amountOperator, setAmountOperator] = useState<AmountOperator>("gt");
  const [amountFrom, setAmountFrom] = useState("");
  const [amountTo, setAmountTo] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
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

  function resolveRange(): { from: string; to: string } {
    const today = new Date();
    // تنسيق التاريخ بالتوقيت المحلي حتى لا تنزاح الحدود يوماً بسبب UTC.
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
    if (quickRange) {
      const start = new Date(today);
      switch (quickRange) {
        case "today":
          break;
        case "week":
          start.setDate(start.getDate() - 6);
          break;
        case "month":
          start.setDate(1);
          break;
        case "30d":
          start.setDate(start.getDate() - 29);
          break;
        case "year":
          start.setMonth(0, 1);
          break;
        case "12m":
          start.setFullYear(start.getFullYear() - 1);
          break;
        case "lastYear":
          return {
            from: iso(new Date(today.getFullYear() - 1, 0, 1)),
            to: iso(new Date(today.getFullYear() - 1, 11, 31)),
          };
      }
      return { from: iso(start), to: iso(today) };
    }
    return { from: dateFrom, to: dateTo };
  }

  const { from: rangeFrom, to: rangeTo } = resolveRange();
  const amountFilter = buildAmountFilter(
    amountField,
    amountOperator,
    amountFrom,
    amountTo
  );

  const filtered = invoices
    .filter((inv) => {
      if (rangeFrom && inv.invoice_date < rangeFrom) return false;
      if (rangeTo && inv.invoice_date > rangeTo) return false;
      if (amountFilter && !amountFilter(inv)) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const cName = inv.contact_id ? contactMap[inv.contact_id] ?? "" : "";
      return (
        inv.invoice_no.toLowerCase().includes(q) ||
        cName.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const diff =
        new Date(a.invoice_date).getTime() - new Date(b.invoice_date).getTime();
      return sortDir === "asc" ? diff : -diff;
    });

  // الإجماليات: عروض الأسعار وأذون الشراء مستبعدة، والمرتجعات مطروحة من الصافي.
  const totalsByType = filtered.reduce<Partial<Record<InvoiceType, number>>>(
    (acc, inv) => {
      acc[inv.invoice_type] =
        (acc[inv.invoice_type] ?? 0) + (inv.total_amount || 0);
      return acc;
    },
    {}
  );
  const baseType: InvoiceType = isSales ? "sale" : "purchase";
  const returnType: InvoiceType = isSales ? "sale_return" : "purchase_return";
  const netTotal =
    (totalsByType[baseType] ?? 0) - (totalsByType[returnType] ?? 0);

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
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="بحث برقم الفاتورة أو اسم الجهة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9"
              />
            </div>
            <select
              value={quickRange}
              onChange={(e) => {
                setQuickRange(e.target.value as typeof quickRange);
                setDateFrom("");
                setDateTo("");
              }}
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">كل الفترات</option>
              <option value="today">اليوم</option>
              <option value="week">آخر 7 أيام</option>
              <option value="30d">آخر 30 يوماً</option>
              <option value="month">هذا الشهر</option>
              <option value="year">هذه السنة</option>
              <option value="lastYear">السنة السابقة</option>
              <option value="12m">آخر 12 شهراً</option>
            </select>
            <Input
              type="date"
              dir="ltr"
              aria-label="من تاريخ"
              value={dateFrom}
              onChange={(e) => {
                setQuickRange("");
                setDateFrom(e.target.value);
              }}
            />
            <Input
              type="date"
              dir="ltr"
              aria-label="إلى تاريخ"
              value={dateTo}
              onChange={(e) => {
                setQuickRange("");
                setDateTo(e.target.value);
              }}
            />
            <select
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value as "asc" | "desc")}
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="desc">التاريخ: الأحدث أولاً</option>
              <option value="asc">التاريخ: الأقدم أولاً</option>
            </select>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={amountField}
              onChange={(e) => setAmountField(e.target.value as AmountField)}
              aria-label="حقل المبلغ"
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">بدون فلتر مبلغ</option>
              <option value="total">الإجمالي</option>
              <option value="paid">المدفوع</option>
              <option value="remaining">المتبقي</option>
            </select>
            <select
              value={amountOperator}
              onChange={(e) =>
                setAmountOperator(e.target.value as AmountOperator)
              }
              aria-label="عامل مقارنة المبلغ"
              disabled={!amountField}
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
            >
              <option value="gt">أكبر من</option>
              <option value="lt">أقل من</option>
              <option value="eq">يساوي</option>
              <option value="between">بين</option>
            </select>
            <Input
              type="number"
              dir="ltr"
              inputMode="decimal"
              aria-label="قيمة المبلغ"
              placeholder="القيمة"
              value={amountFrom}
              disabled={!amountField}
              onChange={(e) => setAmountFrom(e.target.value)}
              className="tabular-nums"
            />
            <Input
              type="number"
              dir="ltr"
              inputMode="decimal"
              aria-label="إلى قيمة"
              placeholder="إلى"
              value={amountTo}
              disabled={!amountField || amountOperator !== "between"}
              onChange={(e) => setAmountTo(e.target.value)}
              className="tabular-nums"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!amountField && !amountFrom && !amountTo}
              onClick={() => {
                setAmountField("");
                setAmountOperator("gt");
                setAmountFrom("");
                setAmountTo("");
              }}
              className="justify-self-start sm:justify-self-auto"
            >
              مسح فلتر المبلغ
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs font-semibold">
            <span>
              عدد المستندات:{" "}
              <span className="tabular-nums text-primary">{filtered.length}</span>
            </span>
            <span>
              {isSales ? "صافي المبيعات:" : "صافي المشتريات:"}{" "}
              <span className="tabular-nums text-primary">
                {formatNumber(netTotal, 2)}{" "}
                ج.م
              </span>
            </span>
            <span>
              المتبقي:{" "}
              <span className="tabular-nums text-destructive">
                {formatNumber(
                  filtered.reduce((s, inv) => {
                    if (inv.invoice_type === "quote" || inv.invoice_type === "purchase_order") return s;
                    return s + (inv.remaining_amount || 0);
                  }, 0),
                  2
                )}{" "}
                ج.م
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-normal text-muted-foreground">
              {Object.entries(totalsByType).map(([type, value]) => (
                <span key={type} className="tabular-nums">
                  {TYPE_LABELS[type as InvoiceType]}:{" "}
                  <span className="font-semibold text-foreground">
                    {formatNumber(value, 2)}
                  </span>
                </span>
              ))}
            </span>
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
