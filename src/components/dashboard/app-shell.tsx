"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Calculator,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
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
  X,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { IdleLockGuard } from "@/components/dashboard/idle-lock-guard";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface NavGroup {
  title: string;
  items: Array<{
    label: string;
    href: string;
    matchPrefix?: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { company, plan, loading } = useCompany();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function renderNavLinks(onItemClick?: () => void) {
    return (
      <div className="space-y-5">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <p className="px-3 text-[11px] font-bold text-muted-foreground">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.matchPrefix
                  ? pathname.startsWith(item.matchPrefix)
                  : pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onItemClick}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                      active
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <IdleLockGuard />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-e border-border bg-card">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <Calculator className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-foreground">
                {company?.name || "المتكامل"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {plan?.name_ar || "نظام المحاسبة"}
              </p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">{renderNavLinks()}</nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-muted-foreground">
              <Boxes className="h-3.5 w-3.5 text-primary" />
              الباقة الحالية
            </span>
            <Badge variant="secondary" className="text-[10px]">
              {plan?.name_ar || "المجانية"}
            </Badge>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="lg:hidden flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              <span className="text-sm font-extrabold">
                {company?.name || "المتكامل"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </Button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-card border-e border-border shadow-xl">
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <span className="text-base font-extrabold">
                  {company?.name || "المتكامل"}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3">
                {renderNavLinks(() => setMobileOpen(false))}
              </nav>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              جاري تحميل بيانات الشركة...
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
