import Link from "next/link";
import { Calculator } from "lucide-react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

interface AppHeaderProps {
  companyName?: string | null;
  rightSlot?: React.ReactNode;
}

export function AppHeader({ companyName, rightSlot }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Calculator className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-extrabold leading-tight">
                المتكامل
              </span>
              <span className="text-[11px] text-muted-foreground">
                {companyName || "المحاسبة الذكية للأعمال"}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeSwitcher />
          {rightSlot}
        </div>
      </div>
    </header>
  );
}
