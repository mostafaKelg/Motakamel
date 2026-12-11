"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";

type BillingCycle = "monthly" | "yearly";

const PLANS = [
  {
    code: "free",
    name: "الباقة المجانية",
    subtitle: "للمحلات الناشئة وبداية التشغيل",
    priceMonthly: 0,
    priceYearly: 0,
    highlighted: false,
    cta: "ابدأ مجاناً الآن",
    features: [
      "مستخدم واحد",
      "حتى 100 صنف في المخزون",
      "حتى 150 فاتورة شهرياً",
      "حتى 50 عميل ومورد",
      "تقارير أساسية وطباعة مبسطة",
    ],
  },
  {
    code: "growth",
    name: "الباقة المتقدمة",
    subtitle: "الأكثر ملاءمة للمحلات النشطة والتجزئة",
    priceMonthly: 299,
    priceYearly: 2990,
    highlighted: true,
    cta: "اختر الباقة المتقدمة",
    features: [
      "حتى 3 مستخدمين",
      "حتى 2,500 صنف في المخزون",
      "فواتير وعملاء غير محدودين + مناديب ووسيط بعمولة",
      "تعدد الخزائن والبنوك والمحافظ",
      "تقارير ضريبية كاملة + تصدير Excel و PDF",
      "قوالب طباعة (80mm / A5 / A4 / بسيط)",
      "اختيار طريقة التكلفة (متوسط مرجح / آخر شراء / FIFO)",
    ],
  },
  {
    code: "pro",
    name: "الباقة الاحترافية",
    subtitle: "لشركات الجملة والتوزيع وتعدد الفروع",
    priceMonthly: 699,
    priceYearly: 6990,
    highlighted: false,
    cta: "اختر الباقة الاحترافية",
    features: [
      "حتى 10 مستخدمين مع مصفوفة صلاحيات",
      "أصناف وفواتير غير محدودة + تعدد خزائن ومخازن وفروع",
      "نظام الأطقم والمكونات (Bundles) + تقارير المحافظات والمناطق",
      "تعديل الفواتير المرحّلة + سجل مراقبة (Audit Log)",
      "كافة قوالب الطباعة (80mm / A5 / A4) وطرق التكلفة",
      "قوائم مالية + مراكز تكلفة + موظفين ومرتبات",
    ],
  },
];

export function PricingSection() {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  return (
    <section
      id="pricing"
      className="scroll-mt-24 md:scroll-mt-28 mx-auto max-w-7xl px-4 py-14 sm:px-6"
    >
      <div className="mb-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-primary">
            <Layers className="h-4 w-4" />
            <span>باقات واضحة بالجنيه المصري</span>
          </div>
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            ابدأ مجاناً وقم بالترقية مع نمو مبيعاتك
          </h2>
          <p className="text-sm text-muted-foreground">
            جميع الباقات تشمل شجرة الحسابات القياسية ومحرك القيود التلقائية، مع إمكانية الترقية عبر إنستا باي والمحافظ الإلكترونية.
          </p>
        </div>

        {/* Monthly / Yearly Toggle */}
        <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted p-1">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={cn(
              "rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer",
              cycle === "monthly"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            الدفع الشهري
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer",
              cycle === "yearly"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>الدفع السنوي</span>
            <Badge variant="default" className="text-[10px]">
              وفر شهرين مجاناً
            </Badge>
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl items-stretch gap-6 md:grid-cols-3">
        {PLANS.map((plan) => {
          const price =
            cycle === "monthly" ? plan.priceMonthly : plan.priceYearly;
          const periodLabel = cycle === "monthly" ? "شهر" : "سنة";

          return (
            <Card
              key={plan.code}
              className={cn(
                "flex flex-col justify-between transition-all",
                plan.highlighted
                  ? "border-primary ring-2 ring-primary/20 shadow-md"
                  : "hover:border-primary/40"
              )}
            >
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{plan.name}</CardTitle>
                    {plan.highlighted && <Badge>الأكثر طلباً</Badge>}
                  </div>
                  <CardDescription>{plan.subtitle}</CardDescription>
                  <div className="pt-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold tabular-nums">
                        {formatNumber(price, 0)}
                      </span>
                      <span className="text-sm font-semibold text-muted-foreground">
                        ج.م / {periodLabel}
                      </span>
                    </div>
                    {cycle === "yearly" && plan.priceMonthly > 0 ? (
                      <p className="mt-1 text-xs font-semibold text-success tabular-nums">
                        توفير {formatNumber(plan.priceMonthly * 2, 0)} ج.م سنوياً
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {plan.priceMonthly === 0
                          ? "بدون بطاقة بنكية"
                          : `أو ${formatNumber(plan.priceYearly, 0)} ج.م سنوياً`}
                      </p>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 border-t border-border pt-4">
                  {plan.features.map((feat) => (
                    <div key={feat} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </CardContent>
              </div>

              <div className="p-[var(--density-card-p)] pt-4">
                <Link href="/login?mode=signup" className="block">
                  <Button
                    variant={plan.highlighted ? "default" : "outline"}
                    className={cn(
                      "w-full rounded-xl",
                      !plan.highlighted && "bg-card/60 hover:bg-muted"
                    )}
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
