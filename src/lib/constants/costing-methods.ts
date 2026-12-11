import type { CostingMethod } from "@/types/database";

export interface CostingMethodOption {
  value: CostingMethod;
  label: string;
  shortDesc: string;
  formulaHint: string;
  paidOnly: boolean;
}

export const COSTING_METHODS: CostingMethodOption[] = [
  {
    value: "weighted_avg",
    label: "المتوسط المرجح (Weighted Average)",
    shortDesc:
      "يحسب متوسط تكلفة الوحدة تلقائياً عند كل فاتورة شراء جديدة، وهو الأنسب والأكثر توازناً لمحلات التجزئة والجملة.",
    formulaHint: "إجمالي قيمة المخزون ÷ إجمالي الكمية المتاحة",
    paidOnly: false,
  },
  {
    value: "last_purchase",
    label: "آخر سعر شراء (Last Purchase)",
    shortDesc:
      "يعتمد آخر سعر تم الشراء به كتكلفة مرجعية لحساب الأرباح، وهو مفيد في الأسواق سريعة تغير الأسعار.",
    formulaHint: "آخر تكلفة شراء مسجلة للصنف",
    paidOnly: true,
  },
  {
    value: "fifo",
    label: "الوارد أولاً صادر أولاً (FIFO)",
    shortDesc:
      "يخرج المخزون الأقدم أولاً عند البيع مع احتساب التكلفة الفعلية لكل دفعة شراء بالترتيب.",
    formulaHint: "الدفعة الأقدم تكلفةً تُخصم أولاً",
    paidOnly: true,
  },
];

export const COSTING_METHOD_LABELS: Record<CostingMethod, string> = {
  weighted_avg: "المتوسط المرجح",
  last_purchase: "آخر سعر شراء",
  fifo: "الوارد أولاً صادر أولاً (FIFO)",
};
