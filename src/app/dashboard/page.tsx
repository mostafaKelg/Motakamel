"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  CheckCircle2,
  FolderTree,
  Lock,
  Package,
  Percent,
  Receipt,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  COSTING_METHODS,
  COSTING_METHOD_LABELS,
} from "@/lib/constants/costing-methods";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Account, CostingMethod, TaxRate } from "@/types/database";

const ACCOUNT_TYPE_LABELS: Record<Account["account_type"], string> = {
  asset: "أصول",
  liability: "التزامات",
  equity: "حقوق ملكية",
  revenue: "إيرادات",
  expense: "مصروفات",
};

export default function DashboardPage() {
  const { company, plan, setCompanyLocal } = useCompany();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [savingCosting, setSavingCosting] = useState(false);
  const [costingMsg, setCostingMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    const companyId = company.id;
    const supabase = createClient();

    async function loadSummary() {
      const [accountsRes, taxRes] = await Promise.all([
        supabase
          .from("accounts")
          .select("*")
          .eq("company_id", companyId)
          .order("code", { ascending: true }),
        supabase
          .from("tax_rates")
          .select("*")
          .eq("company_id", companyId)
          .order("code", { ascending: true }),
      ]);
      if (accountsRes.data) setAccounts(accountsRes.data as Account[]);
      if (taxRes.data) setTaxRates(taxRes.data as TaxRate[]);
    }

    void loadSummary();
  }, [company]);

  const isPaidPlan = plan ? plan.code !== "free" : false;
  const activeCostingMethod: CostingMethod =
    company?.costing_method ?? "weighted_avg";

  async function handleSelectCostingMethod(
    method: CostingMethod,
    paidOnly: boolean
  ) {
    if (!company) return;
    if (paidOnly && !isPaidPlan) {
      setCostingMsg(
        "التبديل إلى هذه الطريقة متاح للباقات المدفوعة فقط (المتقدمة والاحترافية)."
      );
      return;
    }
    if (method === activeCostingMethod) return;

    setCostingMsg(null);
    setSavingCosting(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("companies")
      .update({ costing_method: method })
      .eq("id", company.id);
    setSavingCosting(false);

    if (error) {
      setCostingMsg("تعذّر تحديث طريقة حساب التكلفة. تأكد من صلاحياتك.");
      return;
    }

    setCompanyLocal({ ...company, costing_method: method });
    setCostingMsg(`تم اعتماد طريقة «${COSTING_METHOD_LABELS[method]}» بنجاح.`);
  }

  if (!company) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>تعذّر تحميل بيانات الشركة</CardTitle>
          <CardDescription>
            يرجى التأكد من الاتصال بالخدمة والمحاولة مرة أخرى لاحقاً.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-[var(--density-gap)]">
      <PageHeader
        title={`مرحباً بك في ${company.name}`}
        description="لوحة التحكم الرئيسية وإعدادات التأسيس والبيانات الأساسية"
        actions={
          <Link href="/dashboard/opening-balances/stock">
            <Button size="sm" className="rounded-xl">
              <Scale className="h-4 w-4" />
              إدخال الأرصدة الافتتاحية
            </Button>
          </Link>
        }
      />

      {/* Dexef-Style Quick Launch Tiles */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <Link href="/dashboard/sales/new">
          <Card className="border-primary/25 bg-primary/5 transition-all hover:border-primary hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Receipt className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">فاتورة مبيعات</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/purchases/new">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">فاتورة مشتريات</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/sales/return">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <RotateCcw className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">مرتجع مبيعات</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/purchases/return">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <RotateCcw className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">مرتجع مشتريات</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/catalog/items/new">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Package className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">إضافة صنف</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/cash/receipt">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <ArrowDownLeft className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">استلام نقدية</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/cash/payment">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <ArrowUpRight className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">دفع نقدية</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/cash/expenses">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">المصروفات</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/contacts">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <Users className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">العملاء والموردين</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/dashboard/accounting/journal">
          <Card className="transition-all hover:border-primary/40 hover:shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-2 p-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold">حركة القيود</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-[var(--density-gap)] sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              الشركة النشطة
            </CardDescription>
            <CardTitle>{company.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">
              {plan?.name_ar ?? "الباقة المجانية"}
            </Badge>
            {company.business_type && (
              <Badge variant="outline">{company.business_type}</Badge>
            )}
            {company.whatsapp_phone && (
              <span dir="ltr" className="tabular-nums">
                {company.whatsapp_phone}
              </span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Percent className="h-4 w-4 text-primary" />
              الوضع الضريبي
            </CardDescription>
            <CardTitle>
              {company.tax_enabled ? "الضرائب مفعّلة" : "غير مسجل ضريبياً"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {company.tax_enabled
              ? `النمط الافتراضي: ${
                  company.default_tax_mode === "inclusive"
                    ? "شامل الضريبة"
                    : "غير شامل الضريبة"
                }`
              : "يمكنك تفعيل الضرائب في أي وقت من الإعدادات"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              التكلفة والحسابات
            </CardDescription>
            <CardTitle className="tabular-nums">
              {accounts.length} حساب | {taxRates.length} بند ضريبي
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            طريقة التكلفة:{" "}
            <strong className="text-foreground">
              {COSTING_METHOD_LABELS[activeCostingMethod]}
            </strong>
          </CardContent>
        </Card>
      </div>

      {/* Costing Method Selector Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calculator className="h-4 w-4 text-primary" />
                طريقة حساب تكلفة المخزون والأرباح
              </CardTitle>
              <CardDescription className="mt-1">
                اختر الأسلوب المناسب لطبيعة تجارتك. الباقة المجانية تعتمد المتوسط
                المرجح، والتبديل الحر متاح للباقات المدفوعة.
              </CardDescription>
            </div>
            {!isPaidPlan && (
              <Badge variant="outline">الطرق المتقدمة للباقات المدفوعة</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {costingMsg && (
            <div className="rounded-lg border border-primary/30 bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground">
              {costingMsg}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-3">
            {COSTING_METHODS.map((option) => {
              const isSelected = activeCostingMethod === option.value;
              const isLocked = option.paidOnly && !isPaidPlan;

              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={savingCosting}
                  onClick={() =>
                    handleSelectCostingMethod(option.value, option.paidOnly)
                  }
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-4 text-start transition-all cursor-pointer",
                    isSelected
                      ? "border-primary bg-secondary/60 ring-1 ring-primary/30"
                      : isLocked
                      ? "border-border bg-muted/40 opacity-80 hover:opacity-100"
                      : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {option.label}
                      </span>
                      {isSelected ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      ) : isLocked ? (
                        <Badge variant="outline" className="gap-1 text-[10px]">
                          <Lock className="h-3 w-3" />
                          مدفوعة
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {option.shortDesc}
                    </p>
                  </div>

                  <div className="mt-3 border-t border-border pt-2 text-[11px] font-semibold text-primary">
                    {option.formulaHint}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Chart of Accounts & Tax Rates Preview */}
      <div className="grid gap-[var(--density-gap)] lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderTree className="h-4 w-4 text-primary" />
              شجرة الحسابات القياسية
            </CardTitle>
            <CardDescription>
              دليل الحسابات المعتمد للنشاط التجاري وحسابات الضرائب.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                      الكود
                    </th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                      اسم الحساب
                    </th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                      النوع
                    </th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                      الطبيعة
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {accounts.map((acc) => (
                    <tr
                      key={acc.id}
                      className={
                        acc.is_group
                          ? "bg-muted/30 font-bold"
                          : "hover:bg-muted/20"
                      }
                    >
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono tabular-nums">
                        {acc.code}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        {acc.name_ar}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                        {ACCOUNT_TYPE_LABELS[acc.account_type]}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs">
                        {acc.normal_balance === "debit" ? "مدين" : "دائن"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Percent className="h-4 w-4 text-primary" />
              بنود الضرائب الافتراضية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {taxRates.map((tax) => (
              <div
                key={tax.id}
                className="flex items-center justify-between rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-semibold">{tax.name_ar}</p>
                  <p className="text-xs text-muted-foreground">
                    {tax.code} • {tax.tax_type.toUpperCase()}
                  </p>
                </div>
                <Badge
                  variant={tax.is_default ? "default" : "secondary"}
                  className="tabular-nums"
                >
                  {tax.rate}%
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
