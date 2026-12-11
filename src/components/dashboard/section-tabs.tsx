import React from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FileText,
  FolderKanban,
  Package,
  Percent,
  Receipt,
  RotateCcw,
  Ruler,
  Scale,
  ShoppingBag,
  UserCheck,
  Users,
  Vault,
  Wallet,
  Warehouse,
} from "lucide-react";
import type { TabLinkItem } from "@/components/dashboard/tab-strip";

export const SALES_TABS: TabLinkItem[] = [
  {
    label: "فاتورة مبيعات",
    href: "/dashboard/sales/new",
    icon: <Receipt className="h-4 w-4" />,
  },
  {
    label: "مرتجع مبيعات",
    href: "/dashboard/sales/return",
    icon: <RotateCcw className="h-4 w-4" />,
  },
  {
    label: "عروض الأسعار",
    href: "/dashboard/sales/quotes",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    label: "سجل المبيعات",
    href: "/dashboard/sales",
    icon: <ClipboardList className="h-4 w-4" />,
  },
];

export const PURCHASES_TABS: TabLinkItem[] = [
  {
    label: "فاتورة مشتريات",
    href: "/dashboard/purchases/new",
    icon: <ShoppingBag className="h-4 w-4" />,
  },
  {
    label: "مرتجع مشتريات",
    href: "/dashboard/purchases/return",
    icon: <RotateCcw className="h-4 w-4" />,
  },
  {
    label: "أذون الشراء",
    href: "/dashboard/purchases/orders",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    label: "سجل المشتريات",
    href: "/dashboard/purchases",
    icon: <ClipboardList className="h-4 w-4" />,
  },
];

export const CASH_TABS: TabLinkItem[] = [
  {
    label: "استلام نقدية",
    href: "/dashboard/cash/receipt",
    icon: <ArrowDownLeft className="h-4 w-4" />,
  },
  {
    label: "دفع نقدية",
    href: "/dashboard/cash/payment",
    icon: <ArrowUpRight className="h-4 w-4" />,
  },
  {
    label: "المصروفات",
    href: "/dashboard/cash/expenses",
    icon: <Wallet className="h-4 w-4" />,
  },
  {
    label: "الإيرادات",
    href: "/dashboard/cash/revenues",
    icon: <Vault className="h-4 w-4" />,
  },
  {
    label: "تحويل نقدية",
    href: "/dashboard/cash/transfer",
    icon: <ArrowLeftRight className="h-4 w-4" />,
  },
  {
    label: "سجل النقدية",
    href: "/dashboard/cash",
    icon: <ClipboardList className="h-4 w-4" />,
  },
];

export const ACCOUNTING_TABS: TabLinkItem[] = [
  {
    label: "حركة القيود اليومية",
    href: "/dashboard/accounting/journal",
    icon: <BookOpen className="h-4 w-4" />,
  },
];

export const CATALOG_TABS: TabLinkItem[] = [
  {
    label: "الأصناف والمنتجات",
    href: "/dashboard/catalog/items",
    icon: <Package className="h-4 w-4" />,
  },
  {
    label: "التصنيفات",
    href: "/dashboard/catalog/categories",
    icon: <FolderKanban className="h-4 w-4" />,
  },
  {
    label: "وحدات القياس",
    href: "/dashboard/catalog/units",
    icon: <Ruler className="h-4 w-4" />,
  },
  {
    label: "المخازن",
    href: "/dashboard/catalog/warehouses",
    icon: <Warehouse className="h-4 w-4" />,
  },
];

export const CONTACTS_TABS: TabLinkItem[] = [
  {
    label: "العملاء والموردين",
    href: "/dashboard/contacts",
    icon: <Users className="h-4 w-4" />,
  },
  {
    label: "مناديب المبيعات",
    href: "/dashboard/contacts/sales-reps",
    icon: <UserCheck className="h-4 w-4" />,
  },
];

export const FINANCE_TABS: TabLinkItem[] = [
  {
    label: "الخزائن والبنوك",
    href: "/dashboard/finance/safes",
    icon: <Vault className="h-4 w-4" />,
  },
  {
    label: "بنود الضرائب",
    href: "/dashboard/finance/taxes",
    icon: <Percent className="h-4 w-4" />,
  },
  {
    label: "المصروفات والإيرادات",
    href: "/dashboard/finance/categories",
    icon: <Wallet className="h-4 w-4" />,
  },
];

export const OPENING_TABS: TabLinkItem[] = [
  {
    label: "مخزون أول المدة",
    href: "/dashboard/opening-balances/stock",
    icon: <Package className="h-4 w-4" />,
  },
  {
    label: "أرصدة العملاء والموردين",
    href: "/dashboard/opening-balances/contacts",
    icon: <Users className="h-4 w-4" />,
  },
  {
    label: "أرصدة الخزائن",
    href: "/dashboard/opening-balances/safes",
    icon: <Scale className="h-4 w-4" />,
  },
];
