"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import type { TaxRate, TaxType } from "@/types/database";

const TAX_TYPE_LABELS: Record<TaxType, string> = {
  vat: "ضريبة قيمة مضافة",
  wht: "ضريبة خصم وتحصيل",
  custom: "ضريبة / رسم مخصص",
};

export default function TaxesPage() {
  const { company } = useCompany();
  const [rows, setRows] = useState<TaxRate[]>([]);
  const [nameAr, setNameAr] = useState("");
  const [code, setCode] = useState("");
  const [taxType, setTaxType] = useState<TaxType>("custom");
  const [rate, setRate] = useState("0");
  const [saving, setSaving] = useState(false);

  const loadRows = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("tax_rates")
      .select("*")
      .eq("company_id", company.id)
      .order("code");
    if (data) setRows(data as TaxRate[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("tax_rates")
      .select("*")
      .eq("company_id", company.id)
      .order("code")
      .then(({ data }) => {
        if (active && data) setRows(data as TaxRate[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !nameAr.trim() || !code.trim()) return;
    setSaving(true);
    const supabase = createClient();
    await supabase.from("tax_rates").insert({
      company_id: company.id,
      name_ar: nameAr.trim(),
      code: code.trim().toUpperCase(),
      tax_type: taxType,
      rate: Number(rate) || 0,
    });
    setSaving(false);
    setNameAr("");
    setCode("");
    setRate("0");
    await loadRows();
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("tax_rates").delete().eq("id", id);
    await loadRows();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="بنود الضرائب والرسوم"
        description="إدارة ضريبة القيمة المضافة وضريبة الخصم والتحصيل والرسوم المخصصة"
      />

      <TabStrip tabs={FINANCE_TABS} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 text-base font-bold">إضافة بند ضريبي جديد</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="taxName">اسم البند *</Label>
                <Input
                  id="taxName"
                  placeholder="مثال: رسم تنمية 2%"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxCode">الكود *</Label>
                <Input
                  id="taxCode"
                  dir="ltr"
                  placeholder="DEV2"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxType">النوع</Label>
                <select
                  id="taxType"
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as TaxType)}
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="vat">ضريبة قيمة مضافة</option>
                  <option value="wht">ضريبة خصم وتحصيل</option>
                  <option value="custom">ضريبة / رسم مخصص</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxRate">النسبة (%)</Label>
                <Input
                  id="taxRate"
                  type="number"
                  step="0.01"
                  dir="ltr"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                <Plus className="h-4 w-4" />
                إضافة البند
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
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الاسم</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النوع</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النسبة</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/20">
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono text-xs">
                        {t.code}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                        {t.name_ar}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                        {TAX_TYPE_LABELS[t.tax_type]}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Badge variant={t.is_default ? "default" : "secondary"} className="tabular-nums">
                          {t.rate}%
                        </Badge>
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(t.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
