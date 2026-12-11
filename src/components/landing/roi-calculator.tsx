"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";

export function RoiCalculator() {
  const [dailyInvoices, setDailyInvoices] = useState(80);
  const [branches, setBranches] = useState(2);

  // Realistic operational savings calculation
  // ~2.5 minutes saved per invoice (inventory + journal entry + tax) + 6 hrs/branch/month stocktaking
  const monthlyInvoices = dailyInvoices * 30;
  const savedHoursMonthly = Math.round((monthlyInvoices * 2.5) / 60 + branches * 6);
  const errorReductionPct = Math.min(99, 86 + Math.round((dailyInvoices / 500) * 10) + (branches > 1 ? 3 : 0));

  const recommendedPlan =
    branches > 1 || dailyInvoices > 180
      ? {
          name: "الباقة الاحترافية",
          price: "699 ج.م / شهر",
          reason: "مثالية لتعدد الفروع والخزائن وصلاحيات الفريق المتقدمة",
        }
      : monthlyInvoices > 150
      ? {
          name: "الباقة المتقدمة",
          price: "299 ج.م / شهر",
          reason: "فواتير غير محدودة وتقارير ضريبية وقوالب طباعة كاملة",
        }
      : {
          name: "الباقة المجانية",
          price: "0 ج.م / شهر",
          reason: "كافية تماماً لانطلاقة نشاطك حتى 150 فاتورة شهرياً",
        };

  return (
    <section
      id="calculator"
      className="scroll-mt-24 md:scroll-mt-28 mx-auto max-w-7xl px-4 py-14 sm:px-6"
    >
      <div className="mb-8 max-w-2xl space-y-2">
        <Badge variant="secondary">حاسبة التوفير والعائد</Badge>
        <h2 className="text-2xl font-extrabold sm:text-3xl">
          احسب الوقت والأخطاء التي يوفرها المتكامل لمحلك
        </h2>
        <p className="text-sm text-muted-foreground sm:text-base">
          حرّك المؤشرات وفقاً لحجم مبيعاتك اليومية وشاهد الأثر الفوري على وقتك ودقة حساباتك.
        </p>
      </div>

      <Card className="overflow-hidden border-border bg-card shadow-sm">
        <CardContent className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          {/* Sliders */}
          <div className="space-y-6 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="dailyInvoicesSlider"
                  className="text-sm font-bold text-foreground"
                >
                  عدد الفواتير اليومية
                </label>
                <span className="rounded-lg bg-secondary px-3 py-1 text-sm font-extrabold text-secondary-foreground tabular-nums">
                  {formatNumber(dailyInvoices, 0)} فاتورة / يوم
                </span>
              </div>
              <input
                id="dailyInvoicesSlider"
                type="range"
                min={10}
                max={500}
                step={10}
                value={dailyInvoices}
                onChange={(e) => setDailyInvoices(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
              />
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>10 فواتير</span>
                <span>250 فاتورة</span>
                <span>500 فاتورة</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="branchesSlider"
                  className="text-sm font-bold text-foreground"
                >
                  عدد الفروع أو نقاط البيع
                </label>
                <span className="rounded-lg bg-secondary px-3 py-1 text-sm font-extrabold text-secondary-foreground tabular-nums">
                  {formatNumber(branches, 0)}{" "}
                  {branches === 1 ? "فرع" : branches <= 10 ? "فروع" : "فرعاً"}
                </span>
              </div>
              <input
                id="branchesSlider"
                type="range"
                min={1}
                max={10}
                step={1}
                value={branches}
                onChange={(e) => setBranches(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
              />
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>1 نقطة بيع</span>
                <span>5 نقاط بيع</span>
                <span>10 نقاط بيع</span>
              </div>
            </div>
          </div>

          {/* Live Results */}
          <div className="space-y-4 lg:col-span-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Clock className="h-4 w-4 text-primary" />
                  <span>الساعات الموفرة شهرياً</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-primary tabular-nums">
                  {formatNumber(savedHoursMonthly, 0)} ساعة
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  من الجرد اليدوي وتسجيل القيود اليومية
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>تقليل أخطاء المخزون والتسعير</span>
                </div>
                <p className="mt-2 text-3xl font-extrabold text-success tabular-nums">
                  {formatNumber(errorReductionPct, 0)}%
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  بفضل المتوسط المرجح والربط اللحظي
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-xl border border-primary/30 bg-secondary/50 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>الباقة الأنسب لنشاطك</span>
                </div>
                <p className="text-base font-extrabold text-foreground">
                  {recommendedPlan.name}{" "}
                  <span className="text-sm font-bold text-primary tabular-nums">
                    ({recommendedPlan.price})
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {recommendedPlan.reason}
                </p>
              </div>
              <Link href="/login?mode=signup" className="shrink-0">
                <Button className="w-full rounded-xl sm:w-auto">
                  ابدأ بهذه الباقة
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              <span>
                التقدير مبني على معالجة{" "}
                <strong className="tabular-nums text-foreground">
                  {formatNumber(monthlyInvoices, 0)}
                </strong>{" "}
                فاتورة شهرياً بأتمتة كاملة للقيود والمخزون.
              </span>
            </p>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
