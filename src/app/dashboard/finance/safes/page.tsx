"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, Pencil, Plus, Trash2, Vault } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { FINANCE_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type { Safe, SafeType } from "@/types/database";

const SAFE_TYPE_LABELS: Record<SafeType, string> = {
  cash: "خزينة نقدية",
  bank: "حساب بنكي",
  wallet: "محفظة إلكترونية",
};

export default function SafesPage() {
  const { company, plan } = useCompany();
  const isPaid = plan ? plan.code !== "free" : false;

  const [rows, setRows] = useState<Safe[]>([]);
  const [nameAr, setNameAr] = useState("");
  const [safeType, setSafeType] = useState<SafeType>("cash");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [originalOpening, setOriginalOpening] = useState(0);
  const [hasMovements, setHasMovements] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("safes")
      .select("*")
      .eq("company_id", company.id)
      .order("is_default", { ascending: false })
      .order("name_ar");
    if (data) setRows(data as Safe[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("safes")
      .select("*")
      .eq("company_id", company.id)
      .order("is_default", { ascending: false })
      .order("name_ar")
      .then(({ data }) => {
        if (active && data) setRows(data as Safe[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !nameAr.trim()) return;

    if (!editingId && !isPaid && rows.length >= 1) {
      setFeedback("إضافة أكثر من خزينة متاح للباقات المدفوعة فقط.");
      return;
    }

    setSaving(true);
    setFeedback(null);
    const supabase = createClient();

    if (editingId) {
      const { error } = await supabase
        .from("safes")
        .update({
          name_ar: nameAr.trim(),
          safe_type: safeType,
        })
        .eq("id", editingId);
      if (error) {
        setSaving(false);
        setFeedback(error.message);
        return;
      }

      const openingNum = Number(openingBalance) || 0;
      if (openingNum !== originalOpening) {
        const { error: opErr } = await supabase.rpc(
          "set_safe_opening_balance",
          {
            p_company_id: company.id,
            p_safe_id: editingId,
            p_amount: openingNum,
          }
        );
        if (opErr) {
          setSaving(false);
          setFeedback(opErr.message);
          await loadRows();
          return;
        }
      }
      setSaving(false);
    } else {
      const { data: inserted, error } = await supabase
        .from("safes")
        .insert({
          company_id: company.id,
          name_ar: nameAr.trim(),
          safe_type: safeType,
          is_default: rows.length === 0,
        })
        .select("id")
        .single();

      if (error || !inserted) {
        setSaving(false);
        setFeedback(error?.message ?? "تعذّر إضافة الخزينة.");
        return;
      }

      const openingNum = Number(openingBalance) || 0;
      if (openingNum > 0) {
        const { error: opErr } = await supabase.rpc(
          "set_safe_opening_balance",
          {
            p_company_id: company.id,
            p_safe_id: inserted.id,
            p_amount: openingNum,
          }
        );
        if (opErr) {
          setSaving(false);
          setFeedback(opErr.message);
          await loadRows();
          return;
        }
      }
      setSaving(false);
    }

    setNameAr("");
    setSafeType("cash");
    setOpeningBalance("0");
    setOriginalOpening(0);
    setHasMovements(false);
    setEditingId(null);
    await loadRows();
  }

  async function handleDelete(row: Safe) {
    if (row.is_default) {
      setFeedback("لا يمكن حذف الخزينة الرئيسية الافتراضية.");
      return;
    }
    const supabase = createClient();
    await supabase.from("safes").delete().eq("id", row.id);
    await loadRows();
  }

  const canAddMore = isPaid || rows.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="الخزائن والبنوك والمحافظ"
        description="إدارة الخزائن النقدية والحسابات البنكية والمحافظ الإلكترونية مع رصيدها الافتتاحي"
      />

      <TabStrip tabs={FINANCE_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {editingId ? "تعديل الخزينة" : "إضافة خزينة / حساب جديد"}
              </h2>
              {!isPaid && (
                <Badge variant="outline" className="gap-1 text-[10px]">
                  <Lock className="h-3 w-3" />
                  تعدد الخزائن: مدفوعة
                </Badge>
              )}
            </div>

            {!isPaid && !editingId && rows.length >= 1 && (
              <div className="rounded-xl border border-border bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                الباقة الحالية تشمل <strong>الخزينة الرئيسية</strong> فقط.
                الترقية إلى الباقة الأساسية أو المتقدمة تفتح لك إضافة حسابات بنكية ومحافظ
                وخزائن متعددة.
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="safeName">اسم الخزينة / الحساب *</Label>
                <Input
                  id="safeName"
                  placeholder="مثال: الخزينة الرئيسية، حساب البنك الأهلي"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  disabled={!editingId && !canAddMore}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="safeType">النوع</Label>
                <select
                  id="safeType"
                  value={safeType}
                  onChange={(e) => setSafeType(e.target.value as SafeType)}
                  disabled={!editingId && !canAddMore}
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                >
                  <option value="cash">خزينة نقدية</option>
                  <option value="bank">حساب بنكي</option>
                  <option value="wallet">محفظة إلكترونية</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="safeOpening">الرصيد الافتتاحي (ج.م)</Label>
                <Input
                  id="safeOpening"
                  type="number"
                  step="0.01"
                  min="0"
                  dir="ltr"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  disabled={!editingId && !canAddMore}
                />
                {editingId && hasMovements && (
                  <p className="text-[11px] leading-relaxed text-warning">
                    توجد حركات مسجلة على هذه الخزينة؛ تعديل الرصيد الافتتاحي
                    سيعدّل الرصيد الحالي بمقدار الفارق فقط. لتسوية عجز أو زيادة
                    وسط الفترة يُفضّل استخدام التسويات المالية.
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={saving || (!editingId && !canAddMore)}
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
                      setNameAr("");
                      setSafeType("cash");
                      setOpeningBalance("0");
                      setOriginalOpening(0);
                      setHasMovements(false);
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
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الاسم</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النوع</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الافتتاحي</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الحالي</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-muted-foreground">
                        لا توجد خزائن مضافة بعد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          <div className="flex items-center gap-2">
                            <Vault className="h-4 w-4 text-primary" />
                            <span>{s.name_ar}</span>
                            {s.is_default && (
                              <Badge variant="secondary" className="text-[10px]">
                                افتراضية
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <Badge variant="outline">
                            {SAFE_TYPE_LABELS[s.safe_type]}
                          </Badge>
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground tabular-nums">
                          {formatNumber(s.opening_balance, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                          {formatNumber(s.current_balance, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingId(s.id);
                                setNameAr(s.name_ar);
                                setSafeType(s.safe_type);
                                setOpeningBalance(String(s.opening_balance));
                                setOriginalOpening(Number(s.opening_balance));
                                setHasMovements(
                                  Number(s.current_balance) !==
                                    Number(s.opening_balance)
                                );
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {!s.is_default && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDelete(s)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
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
    </div>
  );
}
