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
    code: "growth",
    name: "الأساسية",
    subtitle: "للمحلات النشطة وبداية التوسع",
    priceMonthly: 199,
    priceYearly: 1990,
    highlighted: false,
    badge: "تجربة مجانية 15 يوماً",
    cta: "جرّب 15 يوماً مجاناً",
    features: [
      "خزائن متعددة",
      "مناديب ووسطاء بعمولة",
      "طرق التكلفة (متوسط مرجح / آخر شراء / FIFO)",
      "قوالب الطباعة (80mm / A5 / A4)",
      "تقارير ضريبية وتصدير Excel و PDF",
    ],
  },
  {
    code: "pro",
    name: "المتقدمة",
    subtitle: "لشركات الجملة والتوزيع وتعدد الفروع",
    priceMonthly: 399,
    priceYearly: 3990,
    highlighted: true,
    badge: "الأكثر طلباً",
    cta: "ابدأ الآن",
    features: [
      "كل مزايا الباقة الأساسية",
      "الأطقم والمكونات (Bundles)",
      "مخازن متعددة",
      "التوزيع الجغرافي (محافظات ومناطق)",
      "تعديل الفواتير المرحّلة + سجل تدقيق",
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
            جرّب 15 يوماً مجاناً، ثم اختر الباقة المناسبة لنشاطك
          </h2>
          <p className="text-sm text-muted-foreground">
            باقتان واضحتان بالجنيه المصري، وكلتاهما تشمل شجرة الحسابات القياسية ومحرك القيود التلقائية، مع إمكانية الترقية عبر إنستا باي والمحافظ الإلكترونية.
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
              وفر شهرين
            </Badge>
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-4xl items-stretch gap-6 md:grid-cols-2">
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>{plan.name}</CardTitle>
                    <Badge
                      variant={plan.highlighted ? "default" : "secondary"}
                    >
                      {plan.badge}
                    </Badge>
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
                        أو {formatNumber(plan.priceYearly, 0)} ج.م سنوياً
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
