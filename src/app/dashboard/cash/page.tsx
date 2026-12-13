"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { CASH_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { CashTransaction, CashVoucherType, Contact, Safe } from "@/types/database";

const VOUCHER_LABELS: Record<CashVoucherType, string> = {
  receipt: "استلام نقدية",
  payment: "دفع نقدية",
  expense: "مصروفات",
  revenue: "إيرادات",
  transfer: "تحويل نقدية",
};

export default function CashListPage() {
  const { company } = useCompany();
  const [rows, setRows] = useState<CashTransaction[]>([]);
  const [safeMap, setSafeMap] = useState<Record<string, string>>({});
  const [contactMap, setContactMap] = useState<Record<string, string>>({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filteredRows = rows.filter((r) => {
    if (dateFrom && r.voucher_date < dateFrom) return false;
    if (dateTo && r.voucher_date > dateTo) return false;
    return true;
  });

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("cash_transactions")
        .select("*")
        .eq("company_id", company.id)
        .order("voucher_date", { ascending: false }),
      supabase.from("safes").select("id, name_ar").eq("company_id", company.id),
      supabase.from("contacts").select("id, name").eq("company_id", company.id),
    ]).then(([txRes, safeRes, contactRes]) => {
      if (!active) return;
      if (txRes.data) setRows(txRes.data as CashTransaction[]);
      if (safeRes.data) {
        setSafeMap(
          Object.fromEntries(
            (safeRes.data as Pick<Safe, "id" | "name_ar">[]).map((s) => [
              s.id,
              s.name_ar,
            ])
          )
        );
      }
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
    });
    return () => {
      active = false;
    };
  }, [company]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="سجل حركة النقدية والسندات"
        description="متابعة سندات القبض والصرف والمصروفات والإيرادات والتحويلات"
        actions={
          <Link href="/dashboard/cash/receipt">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              سند جديد
            </Button>
          </Link>
        }
      />

      <TabStrip tabs={CASH_TABS} />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="cash-date-from" className="text-xs font-semibold text-muted-foreground">
                من تاريخ
              </label>
              <Input
                id="cash-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 w-40"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cash-date-to" className="text-xs font-semibold text-muted-foreground">
                إلى تاريخ
              </label>
              <Input
                id="cash-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 w-40"
              />
            </div>
            {(dateFrom || dateTo) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
              >
                مسح الفلتر
              </Button>
            )}
            <span className="ms-auto text-xs font-semibold text-muted-foreground tabular-nums">
              عدد السندات: {filteredRows.length}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-right text-sm">
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">رقم السند</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النوع</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">التاريخ</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الخزينة</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الجهة / البيان</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted-foreground">
                      {dateFrom || dateTo
                        ? "لا توجد حركات نقدية داخل الفترة المحددة."
                        : "لا توجد حركات نقدية مسجلة بعد."}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono text-xs font-bold tabular-nums">
                        {r.voucher_no}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Badge variant="secondary">
                          {VOUCHER_LABELS[r.voucher_type]}
                        </Badge>
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs tabular-nums">
                        {r.voucher_date}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs">
                        {safeMap[r.safe_id] ?? "—"}
                        {r.target_safe_id ? ` ← ${safeMap[r.target_safe_id] ?? ""}` : ""}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs">
                        {r.contact_id
                          ? contactMap[r.contact_id] ?? "—"
                          : r.notes ?? "—"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                        {formatNumber(r.amount, 2)} ج.م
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
