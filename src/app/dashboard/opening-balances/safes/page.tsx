"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { OPENING_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { Safe } from "@/types/database";

export default function OpeningSafesPage() {
  const { company } = useCompany();
  const [safes, setSafes] = useState<Safe[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("0");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadSafes = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("safes")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar");
    if (data) setSafes(data as Safe[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("safes")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar")
      .then(({ data }) => {
        if (active && data) setSafes(data as Safe[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !selectedId) return;
    setSaving(true);
    setFeedback(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("set_safe_opening_balance", {
      p_company_id: company.id,
      p_safe_id: selectedId,
      p_amount: Number(amount) || 0,
    });
    setSaving(false);

    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback("تم تسجيل الرصيد الافتتاحي للخزينة وتوليد القيد المحاسبي بنجاح.");
    await loadSafes();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="أرصدة أول المدة للخزائن والبنوك"
        description="تحديد النقدية المتاحة بالخزينة أو البنك عند بدء العمل على النظام"
      />

      <TabStrip tabs={OPENING_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 text-base font-bold">رصيد افتتاحي لخزينة</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="safeId">الخزينة / الحساب *</Label>
                <select
                  id="safeId"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  required
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">اختر الخزينة...</option>
                  {safes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_ar}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="safeAmount">الرصيد الافتتاحي (ج.م) *</Label>
                <Input
                  id="safeAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  dir="ltr"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                <CheckCircle2 className="h-4 w-4" />
                {saving ? "جاري الترحيل..." : "اعتماد الرصيد"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الخزينة</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الافتتاحي</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الحالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {safes.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-muted-foreground">
                        أضف الخزائن أولاً من قسم المالية.
                      </td>
                    </tr>
                  ) : (
                    safes.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          {s.name_ar}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          {formatNumber(s.opening_balance, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                          {formatNumber(s.current_balance, 2)} ج.م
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
    </div>
  );
}
