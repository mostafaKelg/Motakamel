"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, Pencil, Percent, Plus, Trash2 } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { CONTACTS_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { Category, CommissionRule, SalesRep } from "@/types/database";

export default function SalesRepsPage() {
  const { company, plan } = useCompany();
  const isPaid = plan ? plan.code !== "free" : false;

  const [rows, setRows] = useState<SalesRep[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rules, setRules] = useState<CommissionRule[]>([]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [commission, setCommission] = useState("0");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Category-based commission rules
  const [ruleRepId, setRuleRepId] = useState("");
  const [ruleCategoryId, setRuleCategoryId] = useState("");
  const [ruleRate, setRuleRate] = useState("0");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const [repsRes, catRes, rulesRes] = await Promise.all([
      supabase
        .from("sales_reps")
        .select("*")
        .eq("company_id", company.id)
        .order("name"),
      supabase
        .from("categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("commission_rules")
        .select("*")
        .eq("company_id", company.id)
        .not("sales_rep_id", "is", null),
    ]);
    if (repsRes.data) setRows(repsRes.data as SalesRep[]);
    if (catRes.data) setCategories(catRes.data as Category[]);
    if (rulesRes.data) setRules(rulesRes.data as CommissionRule[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("sales_reps")
        .select("*")
        .eq("company_id", company.id)
        .order("name"),
      supabase
        .from("categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("commission_rules")
        .select("*")
        .eq("company_id", company.id)
        .not("sales_rep_id", "is", null),
    ]).then(([repsRes, catRes, rulesRes]) => {
      if (!active) return;
      if (repsRes.data) setRows(repsRes.data as SalesRep[]);
      if (catRes.data) setCategories(catRes.data as Category[]);
      if (rulesRes.data) setRules(rulesRes.data as CommissionRule[]);
    });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !name.trim()) return;
    if (!isPaid) {
      setFeedback("إدارة مناديب المبيعات والعمولات متاحة للباقات المدفوعة فقط.");
      return;
    }

    setSaving(true);
    setFeedback(null);
    const supabase = createClient();
    const payload = {
      company_id: company.id,
      name: name.trim(),
      phone: phone.trim() || null,
      commission_rate: Number(commission) || 0,
    };
    const { error } = editingId
      ? await supabase.from("sales_reps").update(payload).eq("id", editingId)
      : await supabase.from("sales_reps").insert(payload);

    setSaving(false);
    if (error) {
      setFeedback(error.message);
      return;
    }
    setName("");
    setPhone("");
    setCommission("0");
    setEditingId(null);
    await loadRows();
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !ruleRepId || !ruleCategoryId || !isPaid) return;
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase.from("commission_rules").upsert(
      {
        company_id: company.id,
        sales_rep_id: ruleRepId,
        category_id: ruleCategoryId,
        commission_rate: Number(ruleRate) || 0,
      },
      { onConflict: "sales_rep_id,category_id" }
    );
    if (error) {
      setFeedback(error.message);
      return;
    }
    setRuleCategoryId("");
    setRuleRate("0");
    await loadRows();
  }

  async function handleDeleteRule(id: string) {
    const supabase = createClient();
    await supabase.from("commission_rules").delete().eq("id", id);
    await loadRows();
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("sales_reps").delete().eq("id", id);
    await loadRows();
  }

  const repMap = Object.fromEntries(rows.map((r) => [r.id, r.name]));
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name_ar]));

  return (
    <div className="space-y-5">
      <PageHeader
        title="مناديب المبيعات والعمولات"
        description="إدارة فريق المبيعات وتحديد نسب العمولات العامة أو حسب التصنيف والمجموعة"
      />

      <TabStrip tabs={CONTACTS_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      {!isPaid && (
        <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
          <span>
            ميزة <strong>مناديب المبيعات والعمولات حسب التصنيف</strong> متاحة
            في الباقات المدفوعة (المتقدمة والاحترافية).
          </span>
          <Badge variant="outline" className="gap-1 shrink-0">
            <Lock className="h-3 w-3" />
            للباقات المدفوعة
          </Badge>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 text-base font-bold">
              {editingId ? "تعديل بيانات المندوب" : "إضافة مندوب جديد"}
            </h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="repName">اسم المندوب *</Label>
                <Input
                  id="repName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isPaid}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="repPhone">رقم الهاتف</Label>
                <Input
                  id="repPhone"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!isPaid}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="repComm">نسبة العمولة الافتراضية (%)</Label>
                <Input
                  id="repComm"
                  type="number"
                  step="0.1"
                  dir="ltr"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  disabled={!isPaid}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={saving || !isPaid}
                  className="flex-1"
                >
                  <Plus className="h-4 w-4" />
                  {editingId ? "حفظ" : "إضافة"}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setName("");
                      setPhone("");
                      setCommission("0");
                    }}
                  >
                    إلغاء
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المندوب</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الهاتف</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">العمولة الافتراضية</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        لا يوجد مناديب مسجلون بعد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          {r.name}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs tabular-nums">
                          {r.phone ?? "—"}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          {formatNumber(r.commission_rate, 1)}%
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingId(r.id);
                                setName(r.name);
                                setPhone(r.phone ?? "");
                                setCommission(String(r.commission_rate));
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(r.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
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

      {/* Category-Based Commission Rules */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Percent className="h-4 w-4 text-primary" />
              العمولات المخصصة حسب التصنيف / المجموعة
            </CardTitle>
            {!isPaid && (
              <Badge variant="outline" className="gap-1 text-[10px]">
                <Lock className="h-3 w-3" />
                للباقات المدفوعة
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleSaveRule}
            className="grid gap-3 sm:grid-cols-4 items-end"
          >
            <div className="space-y-1.5">
              <Label>المندوب *</Label>
              <select
                value={ruleRepId}
                onChange={(e) => setRuleRepId(e.target.value)}
                disabled={!isPaid}
                required
                className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
              >
                <option value="">اختر المندوب...</option>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>التصنيف / المجموعة *</Label>
              <select
                value={ruleCategoryId}
                onChange={(e) => setRuleCategoryId(e.target.value)}
                disabled={!isPaid}
                required
                className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
              >
                <option value="">اختر التصنيف...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>نسبة العمولة (%)</Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="100"
                dir="ltr"
                value={ruleRate}
                onChange={(e) => setRuleRate(e.target.value)}
                disabled={!isPaid}
                required
              />
            </div>
            <Button type="submit" disabled={!isPaid}>
              <Plus className="h-4 w-4" />
              اعتماد النسبة
            </Button>
          </form>

          {rules.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المندوب</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">التصنيف</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">نسبة العمولة</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rules.map((r) => (
                    <tr key={r.id}>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                        {r.sales_rep_id ? repMap[r.sales_rep_id] ?? "—" : "—"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        {catMap[r.category_id] ?? "—"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                        {formatNumber(r.commission_rate, 1)}%
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteRule(r.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
