import type { ColorTheme, ThemeMode, UiDensity } from "@/types/database";

export interface ThemePreferencesState {
  themeMode: ThemeMode;
  colorTheme: ColorTheme;
  uiDensity: UiDensity;
}

export const DEFAULT_THEME_PREFERENCES: ThemePreferencesState = {
  themeMode: "system",
  colorTheme: "corporate-blue",
  uiDensity: "comfortable",
};

export const THEME_STORAGE_KEY = "al-motkamel-theme-prefs";

export const THEME_MODES: Array<{
  value: ThemeMode;
  label: string;
  description: string;
}> = [
  {
    value: "light",
    label: "الوضع النهاري",
    description: "مريح للعمل في الإضاءة العالية والمحلات",
  },
  {
    value: "dark",
    label: "الوضع الليلي",
    description: "مريح للعين في العمل المسائي",
  },
  {
    value: "system",
    label: "تلقائي (النظام)",
    description: "يتبع إعدادات جهازك تلقائياً",
  },
];

export const COLOR_THEMES: Array<{
  value: ColorTheme;
  label: string;
  description: string;
  swatch: string;
  accentSwatch: string;
}> = [
  {
    value: "corporate-blue",
    label: "الأزرق المؤسسي",
    description: "رسمي وواضح للمحاسبة",
    swatch: "#1d4ed8",
    accentSwatch: "#dbeafe",
  },
  {
    value: "emerald-finance",
    label: "الأخضر الزمردي",
    description: "مريح بصرياً ومرتبط بالأنظمة المالية",
    swatch: "#059669",
    accentSwatch: "#d1fae5",
  },
  {
    value: "slate-minimal",
    label: "الرمادي الاردوازي",
    description: "محايد وعصري للتركيز على الأرقام",
    swatch: "#334155",
    accentSwatch: "#e2e8f0",
  },
  {
    value: "warm-amber",
    label: "العنبري الدافئ",
    description: "مناسب للمحلات التجارية ونقاط البيع",
    swatch: "#d97706",
    accentSwatch: "#fef3c7",
  },
];

export const UI_DENSITIES: Array<{
  value: UiDensity;
  label: string;
  description: string;
}> = [
  {
    value: "comfortable",
    label: "مريح (Comfortable)",
    description: "مساحات أوسع لسهولة القراءة واللمس",
  },
  {
    value: "compact",
    label: "مضغوط (Compact)",
    description: "عرض أكبر قدر من صفوف الجداول والفواتير",
  },
];
