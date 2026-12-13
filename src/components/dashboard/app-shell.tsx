"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Boxes,
  Calculator,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { IdleLockGuard } from "@/components/dashboard/idle-lock-guard";
import {
  SIDEBAR_GROUPS,
  type NavItem,
} from "@/components/dashboard/nav-data";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getHiddenGroupIds,
  getServerHiddenGroupIds,
  getServerSidebarCollapsed,
  getSidebarCollapsed,
  setSidebarCollapsed,
  subscribeSidebarPrefs,
  toggleHiddenGroup,
} from "@/components/dashboard/sidebar-prefs";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface RailTooltip {
  label: string;
  top: number;
  left: number;
}

function formatRemainingDays(days: number) {
  if (days === 1) return "يوم واحد";
  if (days === 2) return "يومان";
  if (days >= 3 && days <= 10) return `${days} أيام`;
  return `${days} يوماً`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { company, plan, loading } = useCompany();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [railTip, setRailTip] = useState<RailTooltip | null>(null);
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

  // تفضيلات الشريط (موسّع/مطوي + المجموعات المطوية) من localStorage
  // عبر useSyncExternalStore لقراءة آمنة بعد التحميل بدون عدم تطابق SSR
  const collapsed = useSyncExternalStore(
    subscribeSidebarPrefs,
    getSidebarCollapsed,
    getServerSidebarCollapsed,
  );
  const hiddenGroups = useSyncExternalStore(
    subscribeSidebarPrefs,
    getHiddenGroupIds,
    getServerHiddenGroupIds,
  );

  const subscriptionStatus = company?.subscription_status;
  const subscriptionEndsAt = company?.subscription_ends_at ?? null;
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
  const subscriptionTrial =
    subscriptionStatus === "trialing" && !subscriptionExpired;
  const subscriptionWarning =
    subscriptionExpired ||
    (subscriptionDaysLeft !== null && subscriptionDaysLeft <= 3);

  // إغلاق درج الجوال بمفتاح Escape + منع تمرير المحتوى خلفه
  useEffect(() => {
    if (!mobileOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function isItemActive(item: NavItem) {
    return item.matchPrefix
      ? pathname.startsWith(item.matchPrefix)
      : pathname === item.href;
  }

  // تسمية عائمة للأيقونات في وضع الشريط المطوي (بديل عن Tooltip)
  function showRailTooltip(event: React.MouseEvent<HTMLElement>, label: string) {
    const rect = event.currentTarget.getBoundingClientRect();
    setRailTip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.left - 12,
    });
  }

  function hideRailTooltip() {
    setRailTip(null);
  }

  function renderItem(item: NavItem, variant: "labeled" | "rail") {
    const Icon = item.icon;
    const active = isItemActive(item);
    const activeProps = active ? { "aria-current": "page" as const } : {};

    if (variant === "rail") {
      return (
        <Link
          key={item.href}
          href={item.href}
          aria-label={item.label}
          {...activeProps}
          onMouseEnter={(event) => showRailTooltip(event, item.label)}
          onMouseLeave={hideRailTooltip}
          onFocus={hideRailTooltip}
          className={cn(
            "flex h-[var(--density-control-h)] w-full items-center justify-center rounded-xl transition-colors",
            active
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon className="h-5 w-5 shrink-0" />
        </Link>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        {...activeProps}
        className={cn(
          "flex h-[var(--density-control-h)] items-center gap-2.5 rounded-xl px-3 text-sm font-semibold transition-colors",
          active
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  function renderNav(variant: "expanded" | "rail" | "drawer") {
    // وضع الشريط المطوي (أيقونات فقط، فواصل بين المجموعات)
    if (variant === "rail") {
      return (
        <div>
          {SIDEBAR_GROUPS.map((group, index) => (
            <div key={group.id}>
              {index > 0 && <div className="mx-3 my-1.5 h-px bg-border" />}
              <div className="space-y-0.5 pt-1.5 first:pt-0">
                {group.items.map((item) => renderItem(item, "rail"))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // الحالات الموسّعة: عناوين مجموعات قابلة للطي محفوظة في localStorage
    return (
      <div className="space-y-4">
        {SIDEBAR_GROUPS.map((group) => {
          const isHidden = hiddenGroups.includes(group.id);

          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => toggleHiddenGroup(group.id)}
                aria-expanded={!isHidden}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="truncate">{group.title}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                    // في RTL: مطوي = السهم يشير لليسار، مفتوح = يشير للأسفل
                    isHidden && "rotate-90",
                  )}
                />
              </button>

              {!isHidden && (
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => renderItem(item, "labeled"))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <IdleLockGuard />

      {/* Desktop Sidebar (موسّع ↔ أيقونات فقط) */}
      <aside
        className={cn(
          "hidden border-e border-border bg-card transition-[width] duration-200 ease-out lg:flex lg:shrink-0 lg:flex-col",
          collapsed ? "lg:w-[72px]" : "lg:w-64",
        )}
      >
        {/* الهوية */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-border",
            collapsed ? "justify-center px-2" : "gap-2.5 px-4",
          )}
        >
          <Link
            href="/dashboard"
            className={cn(
              "flex min-w-0 items-center",
              collapsed ? "justify-center" : "gap-2.5",
            )}
            onMouseEnter={
              collapsed
                ? (event) =>
                    showRailTooltip(event, company?.name || "المتكامل")
                : undefined
            }
            onMouseLeave={collapsed ? hideRailTooltip : undefined}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <Calculator className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-foreground">
                  {company?.name || "المتكامل"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {plan?.name_ar || "نظام المحاسبة"}
                </p>
              </div>
            )}
          </Link>
        </div>

        {/* التنقل */}
        <nav className="flex-1 overflow-y-auto p-2">
          {renderNav(collapsed ? "rail" : "expanded")}
        </nav>

        {/* الباقة الحالية */}
        <div className="border-t border-border p-2">
          {collapsed ? (
            <div
              className="flex h-[var(--density-control-h)] items-center justify-center rounded-xl bg-muted/50"
              onMouseEnter={(event) =>
                showRailTooltip(
                  event,
                  `الباقة الحالية: ${plan?.name_ar || "المجانية"}`,
                )
              }
              onMouseLeave={hideRailTooltip}
            >
              <Boxes className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="sr-only">الباقة الحالية</span>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                <Boxes className="h-3.5 w-3.5 text-primary" />
                الباقة الحالية
              </span>
              <Badge variant="secondary" className="text-[10px]">
                {plan?.name_ar || "المجانية"}
              </Badge>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            {/* زر طي/توسيع الشريط (سطح المكتب فقط) */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!collapsed)}
              aria-label={
                collapsed ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"
              }
              aria-expanded={!collapsed}
              className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted lg:inline-flex"
            >
              {collapsed ? (
                <ChevronsLeft className="h-4 w-4" />
              ) : (
                <ChevronsRight className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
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

        {/* Mobile Drawer (ينزلق من بداية السطر في RTL) */}
        <div
          aria-hidden={!mobileOpen}
          inert={!mobileOpen}
          className={cn(
            "fixed inset-0 z-50 overflow-hidden lg:hidden",
            !mobileOpen && "pointer-events-none",
          )}
        >
          <div
            onClick={() => setMobileOpen(false)}
            className={cn(
              "absolute inset-0 bg-black/50 transition-opacity duration-200",
              mobileOpen ? "opacity-100" : "opacity-0",
            )}
          />
          <div
            className={cn(
              "absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col border-e border-border bg-card shadow-xl transition-transform duration-200 ease-out",
              mobileOpen ? "translate-x-0" : "translate-x-full",
            )}
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="text-base font-extrabold">
                {company?.name || "المتكامل"}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="إغلاق القائمة"
                className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
              {renderNav("drawer")}
            </nav>
          </div>
        </div>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {!loading && (subscriptionExpired || subscriptionTrial) && (
            <div
              role="status"
              className={cn(
                "mb-5 flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-semibold",
                subscriptionWarning
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-primary/30 bg-secondary text-secondary-foreground",
              )}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {subscriptionExpired
                  ? "انتهى الاشتراك، النظام للقراءة فقط. جدّد الاشتراك للمتابعة."
                  : subscriptionDaysLeft !== null
                    ? `متبقٍّ ${formatRemainingDays(
                        subscriptionDaysLeft,
                      )} على نهاية الفترة التجريبية.`
                    : "أنت في الفترة التجريبية. اشترك في إحدى الباقات للاستمرار بعد انتهائها."}
              </span>
            </div>
          )}
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              جاري تحميل بيانات الشركة...
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* تسمية عائمة لوضع الأيقونات فقط */}
      {railTip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] -translate-x-full -translate-y-1/2 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground shadow-lg"
          style={{ top: railTip.top, left: railTip.left }}
        >
          {railTip.label}
        </div>
      )}
    </div>
  );
}
