"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  DEFAULT_THEME_PREFERENCES,
  THEME_STORAGE_KEY,
  type ThemePreferencesState,
} from "@/lib/theme/theme-config";
import type { ColorTheme, ThemeMode, UiDensity } from "@/types/database";

interface ThemeContextValue extends ThemePreferencesState {
  resolvedDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  setColorTheme: (theme: ColorTheme) => void;
  setUiDensity: (density: UiDensity) => void;
  isSyncing: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function applyDocumentTheme(prefs: ThemePreferencesState): boolean {
  const root = document.documentElement;
  root.setAttribute("data-theme", prefs.colorTheme);
  root.setAttribute("data-density", prefs.uiDensity);

  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark =
    prefs.themeMode === "dark" ||
    (prefs.themeMode === "system" && systemDark);

  root.classList.toggle("dark", isDark);
  return isDark;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<ThemePreferencesState>(() => {
    if (typeof window === "undefined") return DEFAULT_THEME_PREFERENCES;
    try {
      const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ThemePreferencesState>;
        return {
          themeMode: parsed.themeMode ?? DEFAULT_THEME_PREFERENCES.themeMode,
          colorTheme: parsed.colorTheme ?? DEFAULT_THEME_PREFERENCES.colorTheme,
          uiDensity: parsed.uiDensity ?? DEFAULT_THEME_PREFERENCES.uiDensity,
        };
      }
    } catch {
      // Ignore malformed localStorage
    }
    return DEFAULT_THEME_PREFERENCES;
  });

  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const [isSyncing, setIsSyncing] = useState(false);

  const resolvedDark =
    prefs.themeMode === "dark" || (prefs.themeMode === "system" && systemDark);

  // Apply theme to <html> and listen for OS dark-mode changes
  useEffect(() => {
    applyDocumentTheme(prefs);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setSystemDark(e.matches);
      if (prefs.themeMode === "system") {
        applyDocumentTheme(prefs);
      }
    };
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, [prefs]);

  // Hydrate from Supabase user_preferences when signed in
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let mounted = true;

    async function loadUserPreferences() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const { data } = await supabase
        .from("user_preferences")
        .select("theme_mode, color_theme, ui_density")
        .eq("user_id", user.id)
        .maybeSingle();

      if (data && mounted) {
        setPrefs({
          themeMode: data.theme_mode as ThemeMode,
          colorTheme: data.color_theme as ColorTheme,
          uiDensity: data.ui_density as UiDensity,
        });
      }
    }

    void loadUserPreferences();
    return () => {
      mounted = false;
    };
  }, []);

  const syncWithSupabase = useCallback(
    async (next: ThemePreferencesState) => {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setIsSyncing(true);
      await supabase.from("user_preferences").upsert(
        {
          user_id: user.id,
          theme_mode: next.themeMode,
          color_theme: next.colorTheme,
          ui_density: next.uiDensity,
        },
        { onConflict: "user_id" }
      );
      setIsSyncing(false);
    },
    []
  );

  const updatePrefs = useCallback(
    (updater: (prev: ThemePreferencesState) => ThemePreferencesState) => {
      setPrefs((prev) => {
        const next = updater(prev);
        void syncWithSupabase(next);
        return next;
      });
    },
    [syncWithSupabase]
  );

  const setThemeMode = useCallback(
    (themeMode: ThemeMode) => updatePrefs((p) => ({ ...p, themeMode })),
    [updatePrefs]
  );

  const setColorTheme = useCallback(
    (colorTheme: ColorTheme) => updatePrefs((p) => ({ ...p, colorTheme })),
    [updatePrefs]
  );

  const setUiDensity = useCallback(
    (uiDensity: UiDensity) => updatePrefs((p) => ({ ...p, uiDensity })),
    [updatePrefs]
  );

  return (
    <ThemeContext.Provider
      value={{
        ...prefs,
        resolvedDark,
        setThemeMode,
        setColorTheme,
        setUiDensity,
        isSyncing,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemePreferences() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemePreferences must be used within ThemeProvider");
  }
  return ctx;
}
