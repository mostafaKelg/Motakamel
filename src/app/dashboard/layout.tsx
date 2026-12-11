import React, { Suspense } from "react";
import { AppShell } from "@/components/dashboard/app-shell";
import { CompanyProvider } from "@/components/dashboard/company-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
          جاري التحميل...
        </div>
      }
    >
      <CompanyProvider>
        <AppShell>{children}</AppShell>
      </CompanyProvider>
    </Suspense>
  );
}
