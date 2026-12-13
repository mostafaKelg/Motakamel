"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Lock, Save, ShieldCheck } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { TaxMode } from "@/types/database";

const IDLE_TIMEOUT_OPTIONS = [
  { value: 0, label: "معطّل (لا يتم القفل تلقائياً)" },
  { value: 5, label: "بعد 5 دقائق من عدم النشاط" },
  { value: 15, label: "بعد 15 دقيقة من عدم النشاط" },
  { value: 30, label: "بعد 30 دقيقة من عدم النشاط" },
  { value: 60, label: "بعد ساعة واحدة من عدم النشاط" },
];

export default function SettingsPage() {
  const { company, plan, role, setCompanyLocal } = useCompany();

  const [name, setName] = useState(company?.name ?? "");
  const [phone, setPhone] = useState(company?.phone ?? "");
  const [whatsappPhone, setWhatsappPhone] = useState(
    company?.whatsapp_phone ?? ""
  );
  const [address, setAddress] = useState(company?.address ?? "");
  const [taxEnabled, setTaxEnabled] = useState(company?.tax_enabled ?? false);
  const [taxNumber, setTaxNumber] = useState(company?.tax_number ?? "");
  const [taxMode, setTaxMode] = useState<TaxMode>(
    company?.default_tax_mode ?? "exclusive"
  );
  const [idleLockMinutes, setIdleLockMinutes] = useState<number>(
    Number(company?.settings_json?.idle_lock_minutes ?? 0)
  );
  const [defaultItemTaxExempt, setDefaultItemTaxExempt] = useState(
    company?.settings_json?.default_item_tax_exempt !== false
  );
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, []);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canEdit = role === "owner" || role === "admin";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !canEdit) return;
    setSaving(true);
    setFeedback(null);

    const nextSettings = {
      ...(company.settings_json ?? {}),
      idle_lock_minutes: idleLockMinutes,
      default_item_tax_exempt: defaultItemTaxExempt,
    };

    const supabase = createClient();
    const { data, error } = await supabase
      .from("companies")
      .update({
        name: name.trim(),
        phone: phone.trim() || null,
        whatsapp_phone: whatsappPhone.trim() || null,
        address: address.trim() || null,
        tax_enabled: taxEnabled,
        tax_number: taxEnabled && taxNumber.trim() ? taxNumber.trim() : null,
        default_tax_mode: taxMode,
        settings_json: nextSettings,
      })
      .eq("id", company.id)
      .select("*")
      .single();

    setSaving(false);

    if (error) {
      setFeedback(error.message);
      return;
    }

    if (data) {
      setCompanyLocal(data as typeof company);
    }
    setFeedback("تم حفظ إعدادات الشركة والأمان بنجاح.");
  }

  if (!company) return null;

  const subscriptionStatus = company.subscription_status;
  const subscriptionEndsAt = company.subscription_ends_at;
  const subscriptionEndDate = subscriptionEndsAt
    ? new Date(subscriptionEndsAt)
    : null;
  const subscriptionDaysLeft = subscriptionEndDate && now !== null
    ? Math.ceil((subscriptionEndDate.getTime() - now) / 86400000)
    : null;
  const subscriptionExpired =
    subscriptionStatus === "expired" ||
    subscriptionStatus === "suspended" ||
    (subscriptionDaysLeft !== null &&
      subscriptionDaysLeft <= 0 &&
      (subscriptionStatus === "trialing" ||
        subscriptionStatus === "active" ||
        subscriptionStatus === "past_due"));
  const subscriptionStatusLabel = subscriptionExpired
    ? subscriptionStatus === "suspended"
      ? "موقوف"
      : "منتهي"
    : subscriptionStatus === "trialing"
    ? "تجريبي"
    : subscriptionStatus === "active"
    ? "نشط"
    : subscriptionStatus === "past_due"
    ? "متأخر السداد"
    : "غير محدد";
  const subscriptionBadgeVariant = subscriptionExpired
    ? "outline"
    : subscriptionStatus === "active"
    ? "default"
    : subscriptionStatus === "trialing"
    ? "secondary"
    : "outline";
  const subscriptionBadgeClass = subscriptionExpired
    ? "border-destructive/40 text-destructive"
    : subscriptionStatus === "past_due"
    ? "border-amber-500/40 text-amber-600"
    : undefined;
  const subscriptionEndLabel = subscriptionEndDate
    ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(
        subscriptionEndDate
      )
    : "بلا تاريخ انتهاء";

  return (
    <div className="space-y-5">
      <PageHeader
        title="إعدادات الشركة والأمان"
        description="إدارة بيانات النشاط التجاري والضرائب ومؤقت القفل التلقائي للشاشة"
      />

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span>{feedback}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">البيانات الأساسية والضرائب</CardTitle>
            <CardDescription>
              بيانات النشاط التجاري التي تظهر في الفواتير والتقارير
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sName">اسم الشركة / المحل *</Label>
              <Input
                id="sName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!canEdit}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sWhatsapp">رقم الواتساب</Label>
              <Input
                id="sWhatsapp"
                dir="ltr"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sPhone">هاتف المحل</Label>
              <Input
                id="sPhone"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sAddr">العنوان</Label>
              <Input
                id="sAddr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-border bg-muted/30 p-4 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-sm font-bold">تفعيل النظام الضريبي</p>
                  <p className="text-xs text-muted-foreground">
                    احتساب ضريبة القيمة المضافة والخصم والتحصيل في الفواتير
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={taxEnabled}
                  onChange={(e) => setTaxEnabled(e.target.checked)}
                  disabled={!canEdit}
                  className="h-4 w-4 accent-primary"
                />
              </label>

              {taxEnabled && (
                <div className="grid gap-3 pt-2 sm:grid-cols-2 border-t border-border">
                  <div className="space-y-1.5">
                    <Label htmlFor="sTaxNo">الرقم الضريبي</Label>
                    <Input
                      id="sTaxNo"
                      dir="ltr"
                      value={taxNumber}
                      onChange={(e) => setTaxNumber(e.target.value)}
                      disabled={!canEdit}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sTaxMode">الوضع الافتراضي</Label>
                    <select
                      id="sTaxMode"
                      value={taxMode}
                      onChange={(e) => setTaxMode(e.target.value as TaxMode)}
                      disabled={!canEdit}
                      className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="exclusive">غير شامل الضريبة</option>
                      <option value="inclusive">شامل الضريبة</option>
                    </select>
                  </div>

                  <label className="sm:col-span-2 flex items-center justify-between gap-3 rounded-lg border border-border bg-background/60 p-3 cursor-pointer">
                    <div>
                      <p className="text-sm font-bold">
                        الأصناف الجديدة معفاة من الضريبة افتراضياً
                      </p>
                      <p className="text-xs text-muted-foreground">
                        عند إضافة صنف جديد تبدأ خانة «معفى» مفعّلة، ويمكن تغييرها لكل صنف.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={defaultItemTaxExempt}
                      onChange={(e) => setDefaultItemTaxExempt(e.target.checked)}
                      disabled={!canEdit}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                  </label>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Security & Idle Lock Card */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-primary" />
                قفل الشاشة التلقائي (أمان الجلسة)
              </CardTitle>
              <CardDescription>
                يقفل النظام تلقائياً ويطلب إعادة تسجيل الدخول عند ترك الجهاز دون
                نشاط لحماية الحسابات.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="idleTimer">مدة الخمول قبل القفل</Label>
                <select
                  id="idleTimer"
                  value={idleLockMinutes}
                  onChange={(e) => setIdleLockMinutes(Number(e.target.value))}
                  disabled={!canEdit}
                  className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {IDLE_TIMEOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {!canEdit && (
                <p className="text-[11px] text-muted-foreground">
                  تعديل مؤقت الأمان متاح لمدير النظام / المالك فقط.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />
                الباقة الحالية
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">الباقة</span>
                <Badge variant="secondary">
                  {plan?.name_ar ?? "غير محددة"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">حالة الاشتراك</span>
                <Badge
                  variant={subscriptionBadgeVariant}
                  className={subscriptionBadgeClass}
                >
                  {subscriptionStatusLabel}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">تاريخ الانتهاء</span>
                <span className="font-semibold tabular-nums">
                  {subscriptionEndLabel}
                </span>
              </div>
              {subscriptionStatus === "trialing" &&
                subscriptionDaysLeft !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">المتبقي</span>
                    <span
                      className={`font-bold tabular-nums${
                        subscriptionDaysLeft <= 3 ? " text-destructive" : ""
                      }`}
                    >
                      {subscriptionDaysLeft > 0
                        ? `${subscriptionDaysLeft} يوم`
                        : "انتهت"}
                    </span>
                  </div>
                )}
            </CardContent>
          </Card>

          {canEdit && (
            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "جاري الحفظ..." : "حفظ الإعدادات"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
