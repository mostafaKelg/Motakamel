"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Store,
  User,
} from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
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
import { BUSINESS_TYPES } from "@/lib/constants/business-types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  formatEgyptianMobile,
  isValidEgyptianMobile,
  normalizeEgyptianMobile,
} from "@/lib/validators/auth-helpers";
import type { TaxMode } from "@/types/database";

export default function OnboardingPage() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0].value);
  const [customBusinessType, setCustomBusinessType] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxNumber, setTaxNumber] = useState("");
  const [defaultTaxMode, setDefaultTaxMode] = useState<TaxMode>("exclusive");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      const meta = user.user_metadata as
        | {
            full_name?: string;
            business_type?: string;
            whatsapp_phone?: string;
          }
        | undefined;

      if (meta?.full_name) {
        setOwnerName(meta.full_name);
      }
      if (meta?.whatsapp_phone) {
        setWhatsappPhone(formatEgyptianMobile(meta.whatsapp_phone));
      }
      if (meta?.business_type) {
        const matched = BUSINESS_TYPES.find(
          (b) => b.value === meta.business_type
        );
        if (matched) {
          setBusinessType(matched.value);
        } else {
          setBusinessType("أخرى");
          setCustomBusinessType(meta.business_type);
        }
      }
    });
  }, [router]);

  const resolvedBusinessType =
    businessType === "أخرى"
      ? customBusinessType.trim() || "نشاط تجاري"
      : businessType;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError("الخدمة غير متاحة حالياً. يرجى المحاولة لاحقاً.");
      return;
    }

    const normalizedWhatsapp = normalizeEgyptianMobile(whatsappPhone);
    if (!isValidEgyptianMobile(normalizedWhatsapp)) {
      setError(
        "يرجى إدخال رقم واتساب مصري صحيح مكون من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015)."
      );
      return;
    }

    setLoading(true);
    const supabase = createClient();
    let { error: rpcError } = await supabase.rpc("create_company_onboarding", {
      p_name: companyName,
      p_phone: phone.trim() || normalizedWhatsapp,
      p_address: address || null,
      p_tax_number: taxEnabled && taxNumber ? taxNumber : null,
      p_tax_enabled: taxEnabled,
      p_default_tax_mode: defaultTaxMode,
      p_owner_name: ownerName || null,
      p_business_type: resolvedBusinessType,
      p_whatsapp_phone: normalizedWhatsapp,
    });

    // Backward compatibility if newer RPC arguments haven't been applied yet
    if (
      rpcError &&
      (rpcError.message.includes("p_whatsapp_phone") ||
        rpcError.message.includes("p_business_type"))
    ) {
      const retry = await supabase.rpc("create_company_onboarding", {
        p_name: companyName,
        p_phone: phone.trim() || normalizedWhatsapp,
        p_address: address || null,
        p_tax_number: taxEnabled && taxNumber ? taxNumber : null,
        p_tax_enabled: taxEnabled,
        p_default_tax_mode: defaultTaxMode,
        p_owner_name: ownerName || null,
      });
      rpcError = retry.error;
    }

    setLoading(false);

    if (rpcError) {
      setError(rpcError.message);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <Card className="w-full max-w-xl border-border bg-card shadow-md">
          <CardHeader>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary">
                <Building2 className="h-6 w-6" />
              </div>
              <Badge variant="secondary">الخطوة الأخيرة للبدء</Badge>
            </div>
            <CardTitle className="text-2xl">إعداد شركتك أو نشاطك التجاري</CardTitle>
            <CardDescription>
              سيتم إنشاء شجرة الحسابات القياسية وبنود الضرائب الافتراضية تلقائياً فور الحفظ.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="companyName">اسم الشركة / المحل *</Label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="companyName"
                      placeholder="مثال: شركة النور للتجارة والتوزيع"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                      className="border-border bg-background/60 ps-9 text-foreground"
                    />
                  </div>
                </div>

                {/* WhatsApp Phone (Highlighted & Pre-filled) */}
                <div className="sm:col-span-2 rounded-xl border border-primary/35 bg-primary/5 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="whatsappPhone"
                      className="flex items-center gap-1.5 font-bold text-foreground"
                    >
                      <MessageCircle className="h-4 w-4 text-primary" />
                      رقم الهاتف / الواتساب *
                    </Label>
                    <Badge variant="secondary" className="text-[10px]">
                      تواصل ودعم سريع
                    </Badge>
                  </div>
                  <div className="relative">
                    <MessageCircle className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
                    <Input
                      id="whatsappPhone"
                      type="tel"
                      dir="ltr"
                      inputMode="numeric"
                      placeholder="010 1234 5678"
                      value={whatsappPhone}
                      onChange={(e) =>
                        setWhatsappPhone(formatEgyptianMobile(e.target.value))
                      }
                      required
                      className="border-border bg-background/60 pr-9 pl-3 text-foreground tabular-nums"
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    نستخدم رقم الواتساب للتواصل السريع، الدعم الفني، وتأكيد تفعيل الباقات.
                  </p>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="businessType">نوع النشاط التجاري *</Label>
                  <div className="relative">
                    <Store className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <select
                      id="businessType"
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="flex h-[var(--density-control-h)] w-full rounded-lg border border-border bg-background/60 ps-9 pe-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option
                          key={bt.value}
                          value={bt.value}
                          className="bg-card text-foreground"
                        >
                          {bt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {businessType === "أخرى" && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="customBusinessType">اذكر نوع النشاط *</Label>
                    <Input
                      id="customBusinessType"
                      placeholder="مثال: مفروشات وستائر، مستلزمات طبية..."
                      value={customBusinessType}
                      onChange={(e) => setCustomBusinessType(e.target.value)}
                      required
                      className="border-border bg-background/60 text-foreground"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="ownerName">اسم المسؤول / المالك</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="ownerName"
                      placeholder="مثال: أحمد محمد"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="border-border bg-background/60 ps-9 text-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone">هاتف إضافي للمحل (اختياري)</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="phone"
                      dir="ltr"
                      placeholder="0223456789"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="border-border bg-background/60 pr-9 pl-3 text-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="address">العنوان</Label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="address"
                      placeholder="القاهرة - مدينة نصر"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="border-border bg-background/60 ps-9 text-foreground"
                    />
                  </div>
                </div>
              </div>

              {/* Tax Settings */}
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <p className="text-sm font-bold">تفعيل النظام الضريبي</p>
                    <p className="text-xs text-muted-foreground">
                      تفعيل ضريبة القيمة المضافة (VAT) وضريبة الخصم والتحصيل (WHT)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={taxEnabled}
                    onChange={(e) => setTaxEnabled(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                </label>

                {taxEnabled && (
                  <div className="grid gap-3 pt-2 sm:grid-cols-2 border-t border-border">
                    <div className="space-y-1.5">
                      <Label htmlFor="taxNumber">الرقم الضريبي (التسجيل الضريبي)</Label>
                      <Input
                        id="taxNumber"
                        dir="ltr"
                        placeholder="123-456-789"
                        value={taxNumber}
                        onChange={(e) => setTaxNumber(e.target.value)}
                        className="border-border bg-background/60 text-foreground"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="taxMode">الوضع الافتراضي للأسعار</Label>
                      <select
                        id="taxMode"
                        value={defaultTaxMode}
                        onChange={(e) =>
                          setDefaultTaxMode(e.target.value as TaxMode)
                        }
                        className="flex h-[var(--density-control-h)] w-full rounded-lg border border-border bg-background/60 px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="exclusive" className="bg-card text-foreground">
                          غير شامل الضريبة (Exclusive)
                        </option>
                        <option value="inclusive" className="bg-card text-foreground">
                          شامل الضريبة (Inclusive)
                        </option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                className="w-full rounded-xl shadow-xs"
                size="lg"
                disabled={loading}
              >
                <CheckCircle2 className="h-5 w-5" />
                {loading
                  ? "جاري تأسيس الشركة وشجرة الحسابات..."
                  : "إنشاء الشركة والبدء الآن"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
