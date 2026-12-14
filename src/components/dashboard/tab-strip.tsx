"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface TabLinkItem {
  label: string;
  href: string;
  icon?: React.ReactNode;
}

function pickActiveHref(pathname: string, hrefs: string[]): string | null {
  const matches = hrefs.filter(
    (h) => pathname === h || pathname.startsWith(`${h}/`)
  );
  matches.sort((a, b) => b.length - a.length);
  return matches[0] ?? null;
}

export function TabStrip({ tabs }: { tabs: TabLinkItem[] }) {
  const pathname = usePathname();
  const activeHref = pickActiveHref(
    pathname,
    tabs.map((t) => t.href)
  );

  return (
    <nav
      aria-label="تبويبات القسم"
      className="sticky top-16 z-20 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-background/95 p-1 backdrop-blur shadow-xs"
    >
      {tabs.map((tab) => {
        const active = tab.href === activeHref;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:text-sm",
              active
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground hover:bg-card/50 hover:text-foreground"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
