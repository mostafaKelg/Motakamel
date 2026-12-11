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
import type { Contact } from "@/types/database";

export default function OpeningContactsPage() {
  const { company } = useCompany();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("0");
  const [direction, setDirection] = useState<"debit" | "credit">("debit");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("contacts")
      .select("*")
      .eq("company_id", company.id)
      .order("name");
    if (data) setContacts(data as Contact[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("contacts")
      .select("*")
      .eq("company_id", company.id)
      .order("name")
      .then(({ data }) => {
        if (active && data) setContacts(data as Contact[]);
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
    const { error } = await supabase.rpc("set_contact_opening_balance", {
      p_company_id: company.id,
      p_contact_id: selectedId,
      p_amount: Number(amount) || 0,
      p_direction: direction,
    });
    setSaving(false);

    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback("تم تسجيل الرصيد الافتتاحي وتوليد القيد المحاسبي بنجاح.");
    await loadContacts();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="أرصدة أول المدة للعملاء والموردين"
        description="تحديد المبالغ المستحقة على العملاء أو المستحقة للموردين عند بدء التشغيل"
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
            <h2 className="mb-3 text-base font-bold">تحديد رصيد افتتاحي</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="contactId">العميل / المورد *</Label>
                <select
                  id="contactId"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  required
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">اختر الجهة...</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="direction">طبيعة الرصيد *</Label>
                <select
                  id="direction"
                  value={direction}
                  onChange={(e) =>
                    setDirection(e.target.value as "debit" | "credit")
                  }
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="debit">مدين (عليه لنا)</option>
                  <option value="credit">دائن (له عندنا)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="amount">المبلغ (ج.م) *</Label>
                <Input
                  id="amount"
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
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الاسم</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الافتتاحي</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الحالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {contacts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-muted-foreground">
                        أضف العملاء والموردين أولاً.
                      </td>
                    </tr>
                  ) : (
                    contacts.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          {c.name}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          {formatNumber(c.opening_balance, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                          {formatNumber(c.current_balance, 2)} ج.م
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
