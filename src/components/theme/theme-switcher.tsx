"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Monitor,
  Moon,
  Palette,
  Rows3,
  Rows4,
  Sun,
} from "lucide-react";
import { useThemePreferences } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import {
  COLOR_THEMES,
  THEME_MODES,
  UI_DENSITIES,
} from "@/lib/theme/theme-config";
import { cn } from "@/lib/utils";
import type { ThemeMode } from "@/types/database";

const MODE_ICONS: Record<ThemeMode, React.ReactNode> = {
  light: <Sun className="h-4 w-4" />,
  dark: <Moon className="h-4 w-4" />,
  system: <Monitor className="h-4 w-4" />,
};

export function ThemeSwitcher() {
  const {
    themeMode,
    colorTheme,
    uiDensity,
    setThemeMode,
    setColorTheme,
    setUiDensity,
    isSyncing,
  } = useThemePreferences();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="تخصيص المظهر والثيم"
        className="gap-2"
      >
        <Palette className="h-4 w-4 text-primary" />
        <span className="hidden sm:inline">المظهر</span>
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="إعدادات المظهر"
          className="absolute start-0 top-full z-50 mt-2 w-80 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <span className="text-sm font-bold">تخصيص المظهر</span>
            {isSyncing && (
              <span className="text-xs text-muted-foreground">جاري الحفظ...</span>
            )}
          </div>

          {/* 1. Theme Mode */}
          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              وضع العرض
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_MODES.map((mode) => {
                const active = themeMode === mode.value;
                return (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setThemeMode(mode.value)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-secondary text-secondary-foreground"
                        : "border-border bg-card hover:bg-muted"
                    )}
                  >
                    {MODE_ICONS[mode.value]}
                    <span>{mode.label.replace("الوضع ", "")}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Color Palette */}
          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              لوحة الألوان
            </p>
            <div className="grid grid-cols-2 gap-2">
              {COLOR_THEMES.map((theme) => {
                const active = colorTheme === theme.value;
                return (
                  <button
                    key={theme.value}
                    type="button"
                    onClick={() => setColorTheme(theme.value)}
                    className={cn(
                      "flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-secondary text-secondary-foreground"
                        : "border-border bg-card hover:bg-muted"
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: theme.swatch }}
                      />
                      <span className="truncate">{theme.label}</span>
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. UI Density */}
          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              كثافة العرض
            </p>
            <div className="grid grid-cols-2 gap-2">
              {UI_DENSITIES.map((density) => {
                const active = uiDensity === density.value;
                return (
                  <button
                    key={density.value}
                    type="button"
                    onClick={() => setUiDensity(density.value)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-secondary text-secondary-foreground"
                        : "border-border bg-card hover:bg-muted"
                    )}
                  >
                    {density.value === "comfortable" ? (
                      <Rows3 className="h-3.5 w-3.5" />
                    ) : (
                      <Rows4 className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {density.value === "comfortable" ? "مريح" : "مضغوط"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
