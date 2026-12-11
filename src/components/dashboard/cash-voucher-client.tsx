"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { CASH_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type {
  CashTransaction,
  CashVoucherType,
  Contact,
  ExpenseRevenueCategory,
  Safe,
} from "@/types/database";

const VOUCHER_TITLES: Record<CashVoucherType, { title: string; desc: string }> = {
  receipt: {
    title: "سند استلام نقدية",
    desc: "تحصيل دفعة من عميل أو استلام نقدية من مورد نظير مرتجع",
  },
  payment: {
    title: "سند دفع نقدية",
    desc: "سداد دفعة لمورد أو رد نقدية لعميل نظير مرتجع",
  },
  expense: {
    title: "تسجيل مصروف",
    desc: "صرف مصروفات تشغيلية أو إدارية من الخزينة",
  },
  revenue: {
    title: "تسجيل إيراد متنوع",
    desc: "تحصيل إيرادات إضافية غير متعلقة بفواتير المبيعات",
  },
  transfer: {
    title: "تحويل بين الخزائن",
    desc: "نقل نقدية بين الخزينة والبنك أو المحفظة الإلكترونية",
  },
};

export function CashVoucherClient({
  voucherType,
}: {
  voucherType: CashVoucherType;
}) {
  const router = useRouter();
  const { company } = useCompany();

  const [safes, setSafes] = useState<Safe[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [expenseCats, setExpenseCats] = useState<ExpenseRevenueCategory[]>([]);
  const [revenueCats, setRevenueCats] = useState<ExpenseRevenueCategory[]>([]);

  const [voucherDate, setVoucherDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [safeId, setSafeId] = useState("");
  const [targetSafeId, setTargetSafeId] = useState("");
  const [contactId, setContactId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("safes")
        .select("*")
        .eq("company_id", company.id)
        .order("is_default", { ascending: false }),
      supabase
        .from("contacts")
        .select("*")
        .eq("company_id", company.id)
        .order("name"),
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
    ]).then(([safeRes, contactRes, expRes, revRes]) => {
      if (!active) return;
      const safeList = (safeRes.data ?? []) as Safe[];
      setSafes(safeList);
      setSafeId(safeList[0]?.id ?? "");
      setTargetSafeId(safeList[1]?.id ?? "");
      setContacts((contactRes.data ?? []) as Contact[]);
      setExpenseCats((expRes.data ?? []) as ExpenseRevenueCategory[]);
      setRevenueCats((revRes.data ?? []) as ExpenseRevenueCategory[]);
    });

    return () => {
      active = false;
    };
  }, [company]);

  async function handleSubmit(e: React.FormEvent, goList: boolean) {
    e.preventDefault();
    if (!company || !safeId) return;
    setFeedback(null);
    setSaving(true);

    const supabase = createClient();
    const { data, error } = await supabase.rpc("save_cash_transaction_rpc", {
      p_payload: {
        company_id: company.id,
        voucher_type: voucherType,
        voucher_date: voucherDate,
        safe_id: safeId,
        target_safe_id: voucherType === "transfer" ? targetSafeId || null : null,
        contact_id:
          voucherType === "receipt" || voucherType === "payment"
            ? contactId || null
            : null,
        expense_category_id:
          voucherType === "expense" ? categoryId || null : null,
        revenue_category_id:
          voucherType === "revenue" ? categoryId || null : null,
        amount: Number(amount) || 0,
        discount_amount:
          voucherType === "receipt" || voucherType === "payment"
            ? Number(discountAmount) || 0
            : 0,
        notes: notes.trim() || null,
      },
    });
    setSaving(false);

    if (error || !data) {
      setFeedback(error?.message ?? "تعذّر حفظ السند.");
      return;
    }

    const saved = data as CashTransaction;
    if (goList) {
      router.push("/dashboard/cash");
      router.refresh();
      return;
    }

    setAmount("");
    setDiscountAmount("0");
    setNotes("");
    setFeedback(`تم حفظ السند رقم ${saved.voucher_no} وتوليد القيد بنجاح.`);
  }

  const selectedSafe = safes.find((s) => s.id === safeId);
  const selectedContact = contacts.find((c) => c.id === contactId);
  const meta = VOUCHER_TITLES[voucherType];

  return (
    <div className="space-y-5">
      <PageHeader title={meta.title} description={meta.desc} />
      <TabStrip tabs={CASH_TABS} />

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span>{feedback}</span>
        </div>
      )}

      <Card className="max-w-3xl">
        <CardContent className="p-6">
          <form
            onSubmit={(e) => handleSubmit(e, false)}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="vDate">التاريخ *</Label>
              <Input
                id="vDate"
                type="date"
                dir="ltr"
                value={voucherDate}
                onChange={(e) => setVoucherDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="vSafe">
                  {voucherType === "transfer" ? "من خزينة *" : "الخزينة / البنك *"}
                </Label>
                {selectedSafe && (
                  <span className="text-[11px] font-bold text-primary tabular-nums">
                    الرصيد: {formatNumber(selectedSafe.current_balance, 2)} ج.م
                  </span>
                )}
              </div>
              <select
                id="vSafe"
                value={safeId}
                onChange={(e) => setSafeId(e.target.value)}
                required
                className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                {safes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_ar}
                  </option>
                ))}
              </select>
            </div>

            {voucherType === "transfer" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vTargetSafe">إلى خزينة *</Label>
                <select
                  id="vTargetSafe"
                  value={targetSafeId}
                  onChange={(e) => setTargetSafeId(e.target.value)}
                  required
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">اختر الخزينة المستلمة...</option>
                  {safes
                    .filter((s) => s.id !== safeId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name_ar}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {(voucherType === "receipt" || voucherType === "payment") && (
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="vContact">
                    العميل / المورد (يشمل رديات المرتجع)
                  </Label>
                  {selectedContact && (
                    <span className="text-[11px] font-bold text-primary tabular-nums">
                      الرصيد: {formatNumber(selectedContact.current_balance, 2)} ج.م
                    </span>
                  )}
                </div>
                <select
                  id="vContact"
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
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
            )}

            {voucherType === "expense" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vExpCat">بند المصروف</Label>
                <select
                  id="vExpCat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">مصروفات تشغيلية عامة</option>
                  {expenseCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {voucherType === "revenue" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vRevCat">بند الإيراد</Label>
                <select
                  id="vRevCat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">إيرادات متنوعة</option>
                  {revenueCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="vAmount">المبلغ (ج.م) *</Label>
              <Input
                id="vAmount"
                type="number"
                step="0.01"
                min="0.01"
                dir="ltr"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            {(voucherType === "receipt" || voucherType === "payment") && (
              <div className="space-y-1.5">
                <Label htmlFor="vDisc">خصم تسوية مسموح/مكتسب</Label>
                <Input
                  id="vDisc"
                  type="number"
                  step="0.01"
                  min="0"
                  dir="ltr"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="vNotes">البيان / الملاحظات</Label>
              <Input
                id="vNotes"
                placeholder="تفاصيل العملية..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "جاري الحفظ..." : "حفظ وجديد"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={(e) => handleSubmit(e, true)}
              >
                حفظ وعرض السجل
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
