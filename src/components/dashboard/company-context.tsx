"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Company, CompanyRole, Plan } from "@/types/database";

interface CompanyContextValue {
  loading: boolean;
  company: Company | null;
  plan: Plan | null;
  role: CompanyRole | null;
  userId: string | null;
  refreshCompany: () => Promise<void>;
  setCompanyLocal: (next: Company) => void;
}

const CompanyContext = createContext<CompanyContextValue | undefined>(
  undefined
);

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(() => isSupabaseConfigured());
  const [company, setCompany] = useState<Company | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [role, setRole] = useState<CompanyRole | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    try {
      const isEphemeral =
        window.localStorage.getItem("al_motkamel_ephemeral_flag") === "1";
      const isTabAlive =
        window.sessionStorage.getItem("al_motkamel_tab_alive") === "1";

      if (isEphemeral && !isTabAlive) {
        window.localStorage.removeItem("al_motkamel_ephemeral_flag");
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }
      if (isEphemeral) {
        window.sessionStorage.setItem("al_motkamel_tab_alive", "1");
      }
    } catch {
      // Ignore storage errors
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    setUserId(user.id);

    const { data: membership } = await supabase
      .from("company_users")
      .select("company_id, role")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (!membership) {
      router.replace("/onboarding");
      return;
    }

    setRole(membership.role as CompanyRole);

    const { data: companyData } = await supabase
      .from("companies")
      .select("*")
      .eq("id", membership.company_id)
      .single();

    if (companyData) {
      setCompany(companyData as Company);
      const { data: planData } = await supabase
        .from("plans")
        .select("*")
        .eq("id", companyData.plan_id)
        .single();
      if (planData) setPlan(planData as Plan);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadData();
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadData]);

  return (
    <CompanyContext.Provider
      value={{
        loading,
        company,
        plan,
        role,
        userId,
        refreshCompany: loadData,
        setCompanyLocal: setCompany,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error("useCompany must be used within CompanyProvider");
  }
  return ctx;
}
