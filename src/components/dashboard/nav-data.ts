import type { ComponentType } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  Package,
  Percent,
  Receipt,
  RotateCcw,
  Ruler,
  Scale,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
  Vault,
  Wallet,
  Warehouse,
} from "lucide-react";

/**
 * بيانات التنقل في الشريط الجانبي (نمط يوتيوب).
 *
 * لإضافة قسم جديد: أضف مدخلاً جديداً في SIDEBAR_GROUPS أدناه.
 * لإضافة رابط داخل قسم موجود: أضف عنصراً في مصفوفة items.
 *
 * ملاحظات:
 * - `id` يجب أن يكون فريداً وثابتاً (بالإنجليزية) لأنه يُستخدم لحفظ حالة طي المجموعة
 *   في localStorage تحت المفتاح `al-motkamel-sidebar-hidden-groups`.
 * - `matchPrefix` يجعل الرابط نشطاً لكل المسارات التي تبدأ به (وإلا تطابق المسار الكامل).
 * - الأيقونات من مكتبة lucide-react.
 */

export interface NavItem {
  label: string;
  href: string;
  matchPrefix?: string;
  icon: ComponentType<{ className?: string }>;
}

export interface NavGroup {
  /** معرّف فريد ثابت للمجموعة (لا تستخدم النص العربي حتى لا تضيع الحالة عند تغيير العنوان) */
  id: string;
  title: string;
  items: NavItem[];
}

export const SIDEBAR_GROUPS: NavGroup[] = [
  {
    id: "home",
    title: "الرئيسية",
    items: [
      {
        label: "لوحة التحكم",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: "sales",
    title: "المبيعات",
    items: [
      {
        label: "فاتورة مبيعات",
        href: "/dashboard/sales/new",
        icon: Receipt,
      },
      {
        label: "مرتجع مبيعات",
        href: "/dashboard/sales/return",
        icon: RotateCcw,
      },
      {
        label: "سجل المبيعات والعروض",
        href: "/dashboard/sales",
        icon: ClipboardList,
      },
    ],
  },
  {
    id: "purchases",
    title: "المشتريات",
    items: [
      {
        label: "فاتورة مشتريات",
        href: "/dashboard/purchases/new",
        icon: ShoppingBag,
      },
      {
        label: "مرتجع مشتريات",
        href: "/dashboard/purchases/return",
        icon: RotateCcw,
      },
      {
        label: "سجل المشتريات",
        href: "/dashboard/purchases",
        icon: ClipboardList,
      },
    ],
  },
  {
    id: "cash",
    title: "النقدية والسندات",
    items: [
      {
        label: "استلام نقدية",
        href: "/dashboard/cash/receipt",
        icon: ArrowDownLeft,
      },
      {
        label: "دفع نقدية",
        href: "/dashboard/cash/payment",
        icon: ArrowUpRight,
      },
      {
        label: "المصروفات والإيرادات",
        href: "/dashboard/cash/expenses",
        icon: Wallet,
      },
      {
        label: "تحويل بين الخزائن",
        href: "/dashboard/cash/transfer",
        icon: ArrowLeftRight,
      },
      {
        label: "سجل النقدية",
        href: "/dashboard/cash",
        icon: Vault,
      },
    ],
  },
  {
    id: "accounting",
    title: "المحاسبة",
    items: [
      {
        label: "حركة القيود اليومية",
        href: "/dashboard/accounting/journal",
        icon: BookOpen,
      },
    ],
  },
  {
    id: "catalog",
    title: "الكتالوج والمخزون",
    items: [
      {
        label: "الأصناف والمنتجات",
        href: "/dashboard/catalog/items",
        matchPrefix: "/dashboard/catalog/items",
        icon: Package,
      },
      {
        label: "التصنيفات",
        href: "/dashboard/catalog/categories",
        icon: FolderKanban,
      },
      {
        label: "وحدات القياس",
        href: "/dashboard/catalog/units",
        icon: Ruler,
      },
      {
        label: "المخازن",
        href: "/dashboard/catalog/warehouses",
        icon: Warehouse,
      },
    ],
  },
  {
    id: "contacts",
    title: "العملاء والموردين",
    items: [
      {
        label: "العملاء والموردين",
        href: "/dashboard/contacts",
        icon: Users,
      },
      {
        label: "مناديب المبيعات",
        href: "/dashboard/contacts/sales-reps",
        icon: UserCheck,
      },
    ],
  },
  {
    id: "finance",
    title: "المالية والضرائب",
    items: [
      {
        label: "الخزائن والبنوك",
        href: "/dashboard/finance/safes",
        icon: Vault,
      },
      {
        label: "بنود الضرائب",
        href: "/dashboard/finance/taxes",
        icon: Percent,
      },
      {
        label: "المصروفات والإيرادات",
        href: "/dashboard/finance/categories",
        icon: Wallet,
      },
    ],
  },
  {
    id: "setup",
    title: "التأسيس والأمان",
    items: [
      {
        label: "الأرصدة الافتتاحية",
        href: "/dashboard/opening-balances/stock",
        matchPrefix: "/dashboard/opening-balances",
        icon: Scale,
      },
      {
        label: "الإعدادات والأمان",
        href: "/dashboard/settings",
        icon: Settings,
      },
    ],
  },
];
