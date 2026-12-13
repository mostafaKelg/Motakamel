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
import type { Item } from "@/types/database";

export default function OpeningStockPage() {
  const { company } = useCompany();
  const [items, setItems] = useState<Item[]>([]);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [qty, setQty] = useState("0");
  const [unitCost, setUnitCost] = useState("0");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("items")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar");
    if (data) setItems(data as Item[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("items")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar")
      .then(({ data }) => {
        if (active && data) setItems(data as Item[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !selectedItemId) return;
    setSaving(true);
    setFeedback(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("set_item_opening_stock", {
      p_company_id: company.id,
      p_item_id: selectedItemId,
      p_qty: Number(qty) || 0,
      p_unit_cost: Number(unitCost) || 0,
    });
    setSaving(false);

    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback("تم تسجيل مخزون أول المدة وتوليد القيد الافتتاحي تلقائياً.");
    await loadItems();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="الأرصدة الافتتاحية"
        description="إدخال مخزون أول المدة وأرصدة العملاء والموردين والخزائن مع توليد القيود التلقائية"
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
            <h2 className="mb-3 text-base font-bold">رصيد أول المدة لصنف</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="itemId">الصنف *</Label>
                <select
                  id="itemId"
                  value={selectedItemId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedItemId(id);
                    const found = items.find((i) => i.id === id);
                    if (found) {
                      setQty(String(found.current_stock));
                      setUnitCost(String(found.avg_cost || found.purchase_price));
                    }
                  }}
                  required
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">اختر الصنف...</option>
                  {items
                    .filter((it) => it.item_type !== "bundle")
                    .map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name_ar} ({it.code})
                      </option>
                    ))}
                </select>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  الأطقم غير مدرجة هنا لأن رصيدها يُحسب تلقائياً من مكوناتها.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qty">الكمية الافتتاحية *</Label>
                <Input
                  id="qty"
                  type="number"
                  step="0.001"
                  min="0"
                  dir="ltr"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="unitCost">تكلفة الوحدة (ج.م) *</Label>
                <Input
                  id="unitCost"
                  type="number"
                  step="0.01"
                  min="0"
                  dir="ltr"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                <CheckCircle2 className="h-4 w-4" />
                {saving ? "جاري الترحيل..." : "اعتماد الرصيد الافتتاحي"}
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
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الكود</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الصنف</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الكمية الحالية</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">متوسط التكلفة</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-muted-foreground">
                        أضف الأصناف أولاً من قسم الكتالوج.
                      </td>
                    </tr>
                  ) : (
                    items.map((it) => (
                      <tr key={it.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono text-xs">
                          {it.code}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          {it.name_ar}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          {formatNumber(it.current_stock, 2)}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          {formatNumber(it.avg_cost, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                          {formatNumber(it.current_stock * it.avg_cost, 2)} ج.م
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
