import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme-config";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "المتكامل | برنامج المحاسبة المتكامل لإدارة المشروعات والمحلات",
  description:
    "نظام محاسبي سحابي متكامل باللغة العربية لإدارة المبيعات والمشتريات والمخزون والضرائب لمحلات الجملة والتجزئة.",
};

const themeInitScript = `
(function () {
  try {
    var raw = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    var prefs = raw ? JSON.parse(raw) : {};
    var colorTheme = prefs.colorTheme || "corporate-blue";
    var uiDensity = prefs.uiDensity || "comfortable";
    var themeMode = prefs.themeMode || "system";
    var root = document.documentElement;
    root.setAttribute("data-theme", colorTheme);
    root.setAttribute("data-density", uiDensity);
    var systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (themeMode === "dark" || (themeMode === "system" && systemDark)) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-background text-foreground flex flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
