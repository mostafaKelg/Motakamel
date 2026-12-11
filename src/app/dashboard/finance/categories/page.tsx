"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { FINANCE_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import type { ExpenseRevenueCategory } from "@/types/database";

export default function FinanceCategoriesPage() {
  const { company } = useCompany();
  const [expenses, setExpenses] = useState<ExpenseRevenueCategory[]>([]);
  const [revenues, setRevenues] = useState<ExpenseRevenueCategory[]>([]);
  const [expName, setExpName] = useState("");
  const [revName, setRevName] = useState("");

  const loadAll = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const [expRes, revRes] = await Promise.all([
      supabase
        .from("expense_categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("revenue_categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
    ]);
    if (expRes.data) setExpenses(expRes.data as ExpenseRevenueCategory[]);
    if (revRes.data) setRevenues(revRes.data as ExpenseRevenueCategory[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("expense_categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("revenue_categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
    ]).then(([expRes, revRes]) => {
      if (!active) return;
      if (expRes.data) setExpenses(expRes.data as ExpenseRevenueCategory[]);
      if (revRes.data) setRevenues(revRes.data as ExpenseRevenueCategory[]);
    });
    return () => {
      active = false;
    };
  }, [company]);

  async function addCategory(table: "expense_categories" | "revenue_categories", name: string) {
    if (!company || !name.trim()) return;
    const supabase = createClient();
    await supabase
      .from(table)
      .insert({ company_id: company.id, name_ar: name.trim() });
    if (table === "expense_categories") setExpName("");
    else setRevName("");
    await loadAll();
  }

  async function deleteCategory(table: "expense_categories" | "revenue_categories", id: string) {
    const supabase = createClient();
    await supabase.from(table).delete().eq("id", id);
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="بنود المصروفات والإيرادات"
        description="تعريف بنود المصروفات التشغيلية والإيرادات المتنوعة"
      />

      <TabStrip tabs={FINANCE_TABS} />

      <div className="grid gap-5 md:grid-cols-2">
        {/* Expense Categories */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">بنود المصروفات</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void addCategory("expense_categories", expName);
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="مثال: كهرباء، إيجار، شحن ونقل"
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                required
              />
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                إضافة
              </Button>
            </form>
            <div className="divide-y divide-border rounded-lg border border-border">
              {expenses.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  لا توجد بنود مصروفات بعد.
                </p>
              ) : (
                expenses.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium">{item.name_ar}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => deleteCategory("expense_categories", item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Revenue Categories */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">بنود الإيرادات الأخرى</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void addCategory("revenue_categories", revName);
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="مثال: عمولات توزيع، إيرادات خدمات"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                required
              />
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                إضافة
              </Button>
            </form>
            <div className="divide-y divide-border rounded-lg border border-border">
              {revenues.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  لا توجد بنود إيرادات بعد.
                </p>
              ) : (
                revenues.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium">{item.name_ar}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => deleteCategory("revenue_categories", item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
