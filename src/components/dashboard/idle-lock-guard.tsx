"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { createClient } from "@/lib/supabase/client";

export function IdleLockGuard() {
  const router = useRouter();
  const { company } = useCompany();
  const [warningSeconds, setWarningSeconds] = useState<number | null>(null);

  const rawMinutes = Number(company?.settings_json?.idle_lock_minutes ?? 0);
  const idleMinutes = Number.isFinite(rawMinutes) && rawMinutes > 0 ? rawMinutes : 0;

  const lastActivityRef = useRef<number>(0);
  const signingOutRef = useRef(false);

  useEffect(() => {
    if (idleMinutes <= 0) return;

    lastActivityRef.current = Date.now();
    signingOutRef.current = false;

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
      setWarningSeconds((prev) => (prev !== null ? null : prev));
    };

    const events = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ] as const;

    events.forEach((ev) =>
      window.addEventListener(ev, resetActivity, { passive: true })
    );

    const interval = window.setInterval(async () => {
      if (signingOutRef.current) return;
      const elapsedSec = Math.floor(
        (Date.now() - lastActivityRef.current) / 1000
      );
      const totalSec = idleMinutes * 60;
      const remaining = totalSec - elapsedSec;

      if (remaining <= 0) {
        signingOutRef.current = true;
        const supabase = createClient();
        await supabase.auth.signOut();
        router.replace("/login?locked=1");
        router.refresh();
      } else if (remaining <= 30) {
        setWarningSeconds(remaining);
      } else {
        setWarningSeconds((prev) => (prev !== null ? null : prev));
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetActivity));
      window.clearInterval(interval);
    };
  }, [idleMinutes, router]);

  if (idleMinutes <= 0 || warningSeconds === null) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-4 start-4 z-50 flex items-center gap-2.5 rounded-xl border border-warning/50 bg-card px-4 py-3 text-xs font-semibold text-foreground shadow-lg"
    >
      <Lock className="h-4 w-4 text-warning shrink-0" />
      <span className="tabular-nums">
        سيتم قفل الشاشة تلقائياً خلال {warningSeconds} ثانية لعدم النشاط
      </span>
    </div>
  );
}
