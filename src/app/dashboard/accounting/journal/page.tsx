"use client";

import React, { useEffect, useState } from "react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { ACCOUNTING_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { Account, JournalEntry, JournalEntryLine } from "@/types/database";

export default function JournalEntriesPage() {
  const { company } = useCompany();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [lines, setLines] = useState<JournalEntryLine[]>([]);
  const [accountMap, setAccountMap] = useState<Record<string, Account>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("journal_entries")
        .select("*")
        .eq("company_id", company.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("journal_entry_lines")
        .select("*")
        .eq("company_id", company.id),
      supabase
        .from("accounts")
        .select("*")
        .eq("company_id", company.id),
    ]).then(([entryRes, lineRes, accRes]) => {
      if (!active) return;
      if (entryRes.data) setEntries(entryRes.data as JournalEntry[]);
      if (lineRes.data) setLines(lineRes.data as JournalEntryLine[]);
      if (accRes.data) {
        setAccountMap(
          Object.fromEntries(
            (accRes.data as Account[]).map((a) => [a.id, a])
          )
        );
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [company]);

  const linesByEntry = lines.reduce<Record<string, JournalEntryLine[]>>(
    (acc, l) => {
      if (!acc[l.journal_entry_id]) acc[l.journal_entry_id] = [];
      acc[l.journal_entry_id].push(l);
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="حركة القيود اليومية"
        description="القيود المحاسبية المتولدة تلقائياً من الفواتير والسندات والأرصدة الافتتاحية"
      />

      <TabStrip tabs={ACCOUNTING_TABS} />

      <div className="space-y-3">
        {loading ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              جاري تحميل القيود المحاسبية...
            </CardContent>
          </Card>
        ) : entries.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              لا توجد قيود يومية مسجلة بعد.
            </CardContent>
          </Card>
        ) : (
          entries.map((entry) => {
            const entryLines = linesByEntry[entry.id] ?? [];
            const totalDebit = entryLines.reduce(
              (s, l) => s + Number(l.debit),
              0
            );
            const totalCredit = entryLines.reduce(
              (s, l) => s + Number(l.credit),
              0
            );

            return (
              <Card key={entry.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="font-mono">
                        {entry.entry_no}
                      </Badge>
                      <span className="font-bold text-foreground">
                        {entry.description ?? "قيد محاسبي"}
                      </span>
                    </div>
                    <span className="text-muted-foreground tabular-nums">
                      {entry.entry_date}
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-muted text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2">الحساب</th>
                          <th className="px-3 py-2">البيان</th>
                          <th className="px-3 py-2 w-28">مدين</th>
                          <th className="px-3 py-2 w-28">دائن</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {entryLines.map((l) => {
                          const acc = accountMap[l.account_id];
                          return (
                            <tr key={l.id}>
                              <td className="px-3 py-2 font-semibold">
                                {acc ? `${acc.code} - ${acc.name_ar}` : "حساب"}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground">
                                {l.description ?? "—"}
                              </td>
                              <td className="px-3 py-2 font-bold tabular-nums">
                                {l.debit > 0 ? formatNumber(l.debit, 2) : "—"}
                              </td>
                              <td className="px-3 py-2 font-bold tabular-nums">
                                {l.credit > 0 ? formatNumber(l.credit, 2) : "—"}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-muted/40 font-extrabold">
                          <td colSpan={2} className="px-3 py-2">
                            الإجمالي
                          </td>
                          <td className="px-3 py-2 tabular-nums text-primary">
                            {formatNumber(totalDebit, 2)}
                          </td>
                          <td className="px-3 py-2 tabular-nums text-primary">
                            {formatNumber(totalCredit, 2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
