"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calculator, Menu, X } from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "#features", label: "المميزات" },
  { href: "#calculator", label: "احسب توفيرك" },
  { href: "#how-it-works", label: "كيف يعمل" },
  { href: "#pricing", label: "الباقات" },
  { href: "#security", label: "الأمان" },
];

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleNavClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    const id = href.replace("#", "");
    const el = document.getElementById(id);
    if (!el) return;

    e.preventDefault();
    setMobileOpen(false);
    if (id === "security") {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "smooth",
      });
      return;
    }

    const shouldCenter =
      id === "calculator" ||
      id === "pricing" ||
      id === "how-it-works";
    el.scrollIntoView({
      behavior: "smooth",
      block: shouldCenter ? "center" : "start",
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Right: Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground hover:opacity-90 shrink-0"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Calculator className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold leading-tight">
              المتكامل
            </span>
            <span className="text-[11px] text-muted-foreground">
              المحاسبة الذكية للأعمال
            </span>
          </div>
        </Link>

        {/* Center: Smooth anchor links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted-foreground"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className="transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Left: ThemeSwitcher + CTAs */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <ThemeSwitcher />
          <Link href="/login" className="hidden sm:inline-flex">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-border bg-card/60 hover:bg-muted"
            >
              تسجيل الدخول
            </Button>
          </Link>
          <Link href="/login?mode=signup">
            <Button size="sm" className="rounded-xl shadow-xs">
              جرّب 15 يوماً مجاناً
            </Button>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="القائمة"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-2 text-sm font-medium">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-foreground hover:bg-muted sm:hidden"
            >
              تسجيل الدخول
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
