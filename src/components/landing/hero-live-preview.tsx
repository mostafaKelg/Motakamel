"use client";

import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Package,
  Receipt,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";
import type { TaxMode } from "@/types/database";

const SAMPLE_ITEMS = [
  { name: "طقم إضاءة LED 24 وات", qty: 4, unitPrice: 350, avgCost: 240 },
  { name: "كابل نحاس 4 مم (لفة)", qty: 2, unitPrice: 1200, avgCost: 920 },
];

export function HeroLivePreview() {
  const [taxMode, setTaxMode] = useState<TaxMode>("exclusive");
  const vatRate = 14;

  const rawSum = SAMPLE_ITEMS.reduce(
    (sum, item) => sum + item.qty * item.unitPrice,
    0
  );

  const netTotal =
    taxMode === "exclusive" ? rawSum : rawSum / (1 + vatRate / 100);
  const vatAmount =
    taxMode === "exclusive" ? rawSum * (vatRate / 100) : rawSum - netTotal;
  const grandTotal = taxMode === "exclusive" ? rawSum + vatAmount : rawSum;
  const totalCost = SAMPLE_ITEMS.reduce(
    (sum, item) => sum + item.qty * item.avgCost,
    0
  );

  return (
    <Card className="overflow-hidden border-primary/25 bg-card shadow-xl">
      {/* Top window bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold">
            معاينة حية — فاتورة مبيعات #SAL-0148
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTaxMode("exclusive")}
            className={cn(
              "rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer",
              taxMode === "exclusive"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            غير شامل 14%
          </button>
          <button
            type="button"
            onClick={() => setTaxMode("inclusive")}
            className={cn(
              "rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer",
              taxMode === "inclusive"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            شامل الضريبة
          </button>
        </div>
      </div>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Invoice lines */}
        <div className="rounded-xl border border-border bg-background p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-muted-foreground">
            <span>الصنف والكمية</span>
            <span>الإجمالي</span>
          </div>
          <div className="divide-y divide-border text-xs">
            {SAMPLE_ITEMS.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between py-2"
              >
                <div>
                  <p className="font-semibold text-foreground">{item.name}</p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {item.qty} × {formatNumber(item.unitPrice, 0)} ج.م
                  </p>
                </div>
                <span className="font-bold tabular-nums">
                  {formatNumber(item.qty * item.unitPrice, 0)} ج.م
                </span>
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-1 border-t border-border pt-2.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>صافي المبيعات</span>
              <span className="tabular-nums">{formatNumber(netTotal, 2)} ج.م</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>ضريبة القيمة المضافة (14%)</span>
              <span className="tabular-nums">{formatNumber(vatAmount, 2)} ج.م</span>
            </div>
            <div className="flex justify-between pt-1 text-sm font-extrabold text-primary">
              <span>إجمالي الفاتورة</span>
              <span className="tabular-nums">{formatNumber(grandTotal, 2)} ج.م</span>
            </div>
          </div>
        </div>

        {/* Automatic Background Accounting + Inventory Snapshot */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted/35 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                القيد المحاسبي التلقائي
              </span>
              <Badge variant="secondary" className="text-[10px]">
                متوازن
              </Badge>
            </div>
            <div className="space-y-1 text-[11px] text-muted-foreground tabular-nums">
              <div className="flex justify-between">
                <span>مدين: الخزينة الرئيسية</span>
                <span className="font-semibold text-foreground">
                  {formatNumber(grandTotal, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>دائن: إيرادات المبيعات</span>
                <span className="font-semibold text-foreground">
                  {formatNumber(netTotal, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>دائن: ض.ق.م مخرجات</span>
                <span className="font-semibold text-foreground">
                  {formatNumber(vatAmount, 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/35 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                <Package className="h-3.5 w-3.5 text-primary" />
                حركة المخزون والربح
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            </div>
            <div className="space-y-1 text-[11px] text-muted-foreground tabular-nums">
              <div className="flex justify-between">
                <span>خصم المخزون الفوري</span>
                <span className="font-semibold text-foreground">6 وحدات</span>
              </div>
              <div className="flex justify-between">
                <span>التكلفة المحفوظة</span>
                <span className="font-semibold text-foreground">
                  {formatNumber(totalCost, 0)} ج.م
                </span>
              </div>
              <div className="flex justify-between">
                <span>صافي ربح الفاتورة</span>
                <span className="font-bold text-success">
                  {formatNumber(netTotal - totalCost, 0)} ج.م
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 rounded-lg bg-secondary/70 px-3 py-2 text-[11px] font-semibold text-secondary-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span>يتم الترحيل في عملية ذرية واحدة دون تدخل محاسبي يدوي</span>
        </div>
      </CardContent>
    </Card>
  );
}
