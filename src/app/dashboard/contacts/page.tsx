"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Handshake,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { ExcelImportButton } from "@/components/dashboard/excel-import-button";
import { PageHeader } from "@/components/dashboard/page-header";
import { CONTACTS_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EGYPT_GOVERNORATES } from "@/lib/constants/egypt-governorates";
import { createClient } from "@/lib/supabase/client";
import { cn, formatNumber } from "@/lib/utils";
import type {
  Category,
  CommissionRule,
  Contact,
  ContactType,
  SalesRep,
} from "@/types/database";

const TYPE_LABELS: Record<ContactType, string> = {
  customer: "عميل",
  supplier: "مورد",
  both: "عميل ومورد معاً",
};

export default function ContactsPage() {
  const { company, plan } = useCompany();
  const isPro = plan?.code === "pro";
  const isPaid = plan ? plan.code !== "free" : false;

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brokerRules, setBrokerRules] = useState<CommissionRule[]>([]);
  const [filterType, setFilterType] = useState<"all" | ContactType | "broker">(
    "all"
  );
  const [filterGov, setFilterGov] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [taxNumber, setTaxNumber] = useState("");
  const [type, setType] = useState<ContactType>("customer");
  const [salesRepId, setSalesRepId] = useState("");

  // Broker / Commission Client (Paid Plans)
  const [isBroker, setIsBroker] = useState(false);
  const [commissionRate, setCommissionRate] = useState("0");
  const [ruleCategoryId, setRuleCategoryId] = useState("");
  const [ruleRate, setRuleRate] = useState("0");

  // Geographic Distribution (Pro Plan)
  const [governorate, setGovernorate] = useState("");
  const [cityArea, setCityArea] = useState("");
  const [locationUrl, setLocationUrl] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const [contactsRes, repsRes, catRes, rulesRes] = await Promise.all([
      supabase
        .from("contacts")
        .select("*")
        .eq("company_id", company.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales_reps")
        .select("*")
        .eq("company_id", company.id)
        .order("name"),
      supabase
        .from("categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("commission_rules")
        .select("*")
        .eq("company_id", company.id)
        .not("broker_contact_id", "is", null),
    ]);
    if (contactsRes.data) setContacts(contactsRes.data as Contact[]);
    if (repsRes.data) setSalesReps(repsRes.data as SalesRep[]);
    if (catRes.data) setCategories(catRes.data as Category[]);
    if (rulesRes.data) setBrokerRules(rulesRes.data as CommissionRule[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("contacts")
        .select("*")
        .eq("company_id", company.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales_reps")
        .select("*")
        .eq("company_id", company.id)
        .order("name"),
      supabase
        .from("categories")
        .select("*")
        .eq("company_id", company.id)
        .order("name_ar"),
      supabase
        .from("commission_rules")
        .select("*")
        .eq("company_id", company.id)
        .not("broker_contact_id", "is", null),
    ]).then(([contactsRes, repsRes, catRes, rulesRes]) => {
      if (!active) return;
      if (contactsRes.data) setContacts(contactsRes.data as Contact[]);
      if (repsRes.data) setSalesReps(repsRes.data as SalesRep[]);
      if (catRes.data) setCategories(catRes.data as Category[]);
      if (rulesRes.data) setBrokerRules(rulesRes.data as CommissionRule[]);
    });
    return () => {
      active = false;
    };
  }, [company]);

  function openNewForm() {
    setEditingId(null);
    setName("");
    setPhone("");
    setAddress("");
    setTaxNumber("");
    setType("customer");
    setSalesRepId("");
    setIsBroker(false);
    setCommissionRate("0");
    setRuleCategoryId("");
    setRuleRate("0");
    setGovernorate("");
    setCityArea("");
    setLocationUrl("");
    setFeedback(null);
    setShowForm(true);
  }

  function openEditForm(c: Contact) {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone ?? "");
    setAddress(c.address ?? "");
    setTaxNumber(c.tax_number ?? "");
    setType(c.type);
    setSalesRepId(c.sales_rep_id ?? "");
    setIsBroker(Boolean(c.is_technician));
    setCommissionRate(String(c.commission_rate ?? 0));
    setRuleCategoryId("");
    setRuleRate("0");
    setGovernorate(c.governorate ?? "");
    setCityArea(c.city_area ?? "");
    setLocationUrl(c.location_url ?? "");
    setFeedback(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;

    if (isBroker && !isPaid) {
      setFeedback("ميزة العميل والوسيط بعمولة متاحة للباقات المدفوعة فقط.");
      return;
    }

    setSaving(true);
    setFeedback(null);

    const supabase = createClient();
    const payload = {
      company_id: company.id,
      name: name.trim(),
      phone: phone.trim() || null,
      address: address.trim() || null,
      tax_number: taxNumber.trim() || null,
      type,
      sales_rep_id: isPaid ? salesRepId || null : null,
      is_technician: isPaid ? isBroker : false,
      commission_rate: isPaid && isBroker ? Number(commissionRate) || 0 : 0,
      governorate: isPro ? governorate.trim() || null : null,
      city_area: isPro ? cityArea.trim() || null : null,
      location_url: isPro ? locationUrl.trim() || null : null,
    };

    const { error } = editingId
      ? await supabase.from("contacts").update(payload).eq("id", editingId)
      : await supabase.from("contacts").insert(payload);

    setSaving(false);
    if (error) {
      setFeedback(
        error.message.includes("row-level security")
          ? "لقد وصلت إلى الحد الأقصى للعملاء والموردين في باقتك الحالية."
          : error.message
      );
      return;
    }
    setShowForm(false);
    await loadAll();
  }

  async function handleAddBrokerRule() {
    if (!company || !editingId || !ruleCategoryId || !isPaid) return;
    const supabase = createClient();
    const { error } = await supabase.from("commission_rules").upsert(
      {
        company_id: company.id,
        broker_contact_id: editingId,
        category_id: ruleCategoryId,
        commission_rate: Number(ruleRate) || 0,
      },
      { onConflict: "broker_contact_id,category_id" }
    );
    if (error) {
      setFeedback(error.message);
      return;
    }
    setRuleCategoryId("");
    setRuleRate("0");
    await loadAll();
  }

  async function handleDeleteBrokerRule(ruleId: string) {
    const supabase = createClient();
    await supabase.from("commission_rules").delete().eq("id", ruleId);
    await loadAll();
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("contacts").delete().eq("id", id);
    await loadAll();
  }

  async function handleExcelImport(rows: Record<string, unknown>[]) {
    if (!company) return;
    const payload = rows
      .map((r) => {
        const rawType = String(r["النوع"] || r["type"] || "عميل").trim();
        const resolvedType: ContactType =
          rawType.includes("معاً") || rawType === "both"
            ? "both"
            : rawType.includes("مورد") || rawType === "supplier"
            ? "supplier"
            : "customer";
        return {
          company_id: company.id,
          name: String(r["الاسم"] || r["name"] || "").trim(),
          phone: String(r["الهاتف"] || r["phone"] || "").trim() || null,
          tax_number:
            String(r["الرقم الضريبي"] || r["tax_number"] || "").trim() || null,
          address: String(r["العنوان"] || r["address"] || "").trim() || null,
          type: resolvedType,
          ...(isPro
            ? {
                governorate:
                  String(r["المحافظة"] || r["governorate"] || "").trim() || null,
                city_area:
                  String(r["المنطقة"] || r["city_area"] || "").trim() || null,
              }
            : {}),
        };
      })
      .filter((r) => r.name.length > 0);

    if (payload.length === 0) return;
    const supabase = createClient();
    const { error } = await supabase.from("contacts").insert(payload);
    if (error) {
      setFeedback("تعذّر استيراد بعض الجهات (تحقق من حد الباقة).");
      return;
    }
    setFeedback(`تم استيراد ${payload.length} جهة بنجاح.`);
    await loadAll();
  }

  const filtered = contacts.filter((c) => {
    if (filterType === "broker" && !c.is_technician) return false;
    if (filterType !== "all" && filterType !== "broker" && c.type !== filterType) {
      return false;
    }
    if (filterGov && c.governorate !== filterGov) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? "").toLowerCase().includes(q) ||
      (c.tax_number ?? "").toLowerCase().includes(q) ||
      (c.city_area ?? "").toLowerCase().includes(q)
    );
  });

  const repMap = Object.fromEntries(salesReps.map((r) => [r.id, r.name]));
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name_ar]));
  const editingRules = brokerRules.filter(
    (r) => r.broker_contact_id === editingId
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="العملاء والموردين"
        description="إدارة حسابات العملاء والموردين والوسيط بعمولة والتوزيع الجغرافي"
        actions={
          <>
            <ExcelImportButton
              templateFileName="نموذج_العملاء_والموردين"
              templateHeaders={[
                "الاسم",
                "الهاتف",
                "النوع",
                "الرقم الضريبي",
                "العنوان",
                "المحافظة",
                "المنطقة",
              ]}
              sampleRow={{
                الاسم: "شركة الأمل للتجارة",
                الهاتف: "01012345678",
                النوع: "عميل",
                "الرقم الضريبي": "123-456-789",
                العنوان: "شارع التسعين",
                المحافظة: "القاهرة",
                المنطقة: "التجمع الخامس",
              }}
              onImportRows={handleExcelImport}
            />
            <Button size="sm" onClick={openNewForm}>
              <Plus className="h-4 w-4" />
              إضافة جهة جديدة
            </Button>
          </>
        }
      />

      <TabStrip tabs={CONTACTS_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      {showForm && (
        <Card className="border-primary/40">
          <CardContent className="p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {editingId ? "تعديل بيانات الجهة" : "إضافة عميل / مورد"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cName">الاسم *</Label>
                  <Input
                    id="cName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cType">التصنيف *</Label>
                  <select
                    id="cType"
                    value={type}
                    onChange={(e) => setType(e.target.value as ContactType)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="customer">عميل</option>
                    <option value="supplier">مورد</option>
                    <option value="both">عميل ومورد معاً</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cPhone">رقم الهاتف</Label>
                  <Input
                    id="cPhone"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cTax">الرقم الضريبي</Label>
                  <Input
                    id="cTax"
                    dir="ltr"
                    value={taxNumber}
                    onChange={(e) => setTaxNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="cRep">المندوب المسؤول</Label>
                    {!isPaid && (
                      <span className="text-[10px] text-muted-foreground">
                        للمدفوعة
                      </span>
                    )}
                  </div>
                  <select
                    id="cRep"
                    disabled={!isPaid}
                    value={salesRepId}
                    onChange={(e) => setSalesRepId(e.target.value)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                  >
                    <option value="">بدون مندوب</option>
                    {salesReps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cAddr">العنوان التفصيلي</Label>
                  <Input
                    id="cAddr"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>

              {/* Broker / Commission Option (Paid Plans) */}
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={isBroker}
                      disabled={!isPaid}
                      onChange={(e) => setIsBroker(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <Handshake className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <p className="text-sm font-bold">
                        يعمل عميل ووسيط بعمولة
                      </p>
                      <p className="text-xs text-muted-foreground">
                        يحتفظ بحساب واحد كعميل مع إمكانية اختياره كوسيط عمولة في
                        فواتير الزبائن.
                      </p>
                    </div>
                  </label>
                  {!isPaid && (
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Lock className="h-3 w-3" />
                      للباقات المدفوعة
                    </Badge>
                  )}
                </div>

                {isBroker && isPaid && (
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="max-w-xs space-y-1.5">
                      <Label htmlFor="techComm">
                        نسبة العمولة العامة (%)
                      </Label>
                      <Input
                        id="techComm"
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        dir="ltr"
                        value={commissionRate}
                        onChange={(e) => setCommissionRate(e.target.value)}
                      />
                    </div>

                    {editingId && (
                      <div className="rounded-lg border border-border bg-background/60 p-3 space-y-2.5">
                        <p className="text-xs font-bold">
                          عمولة مخصصة حسب التصنيف / المجموعة
                        </p>
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="min-w-[180px] flex-1 space-y-1">
                            <Label className="text-xs">التصنيف</Label>
                            <select
                              value={ruleCategoryId}
                              onChange={(e) => setRuleCategoryId(e.target.value)}
                              className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                            >
                              <option value="">اختر التصنيف...</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name_ar}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="w-28 space-y-1">
                            <Label className="text-xs">النسبة (%)</Label>
                            <Input
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              dir="ltr"
                              value={ruleRate}
                              onChange={(e) => setRuleRate(e.target.value)}
                              className="h-9"
                            />
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={handleAddBrokerRule}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            إضافة
                          </Button>
                        </div>

                        {editingRules.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {editingRules.map((r) => (
                              <Badge
                                key={r.id}
                                variant="secondary"
                                className="gap-1.5 py-1"
                              >
                                <span>
                                  {catMap[r.category_id] ?? "تصنيف"}:{" "}
                                  {r.commission_rate}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBrokerRule(r.id)}
                                  className="text-destructive hover:opacity-80 cursor-pointer"
                                >
                                  ×
                                </button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Geographic Distribution (Pro Plan - Visible to All Plans) */}
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-sm font-bold">
                        بيانات التوزيع الجغرافي (المحافظات والمناطق)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        لاستخراج تقارير المبيعات والتحصيل والمديونيات حسب المحافظة
                        والمنطقة.
                      </p>
                    </div>
                  </div>
                  {!isPro && (
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Lock className="h-3 w-3" />
                      للباقة الاحترافية
                    </Badge>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3 pt-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="cGov">المحافظة</Label>
                    <select
                      id="cGov"
                      disabled={!isPro}
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                    >
                      <option value="">اختر المحافظة...</option>
                      {EGYPT_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cArea">المدينة / المنطقة</Label>
                    <Input
                      id="cArea"
                      disabled={!isPro}
                      placeholder="مثال: مدينة نصر / سموحة"
                      value={cityArea}
                      onChange={(e) => setCityArea(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cMap">رابط الموقع (خرائط جوجل)</Label>
                    <Input
                      id="cMap"
                      dir="ltr"
                      disabled={!isPro}
                      placeholder="https://maps.google.com/..."
                      value={locationUrl}
                      onChange={(e) => setLocationUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "جاري الحفظ..." : "حفظ"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="بحث بالاسم أو الهاتف أو المنطقة..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pr-9"
                />
              </div>

              {isPro && (
                <select
                  value={filterGov}
                  onChange={(e) => setFilterGov(e.target.value)}
                  className="h-[var(--density-control-h)] rounded-lg border border-input bg-background px-3 text-xs"
                >
                  <option value="">كل المحافظات</option>
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 text-xs">
              {(["all", "customer", "supplier", "both", "broker"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={cn(
                      "rounded-md px-3 py-1.5 font-semibold cursor-pointer",
                      filterType === t
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t === "all"
                      ? "الكل"
                      : t === "broker"
                      ? "وسيط بعمولة"
                      : TYPE_LABELS[t]}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-right text-sm">
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الاسم</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">النوع</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الهاتف</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المحافظة / المنطقة</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المندوب</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد الحالي</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      لا توجد جهات مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20">
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{c.name}</span>
                          {c.is_technician && (
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <Handshake className="h-3 w-3 text-primary" />
                              وسيط ({c.commission_rate}%)
                            </Badge>
                          )}
                        </div>
                        {c.tax_number && (
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            ضريبي: {c.tax_number}
                          </span>
                        )}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <Badge variant="secondary">{TYPE_LABELS[c.type]}</Badge>
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs tabular-nums">
                        {c.phone ?? "—"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                        {c.governorate || c.city_area ? (
                          <div className="flex items-center gap-1.5">
                            <span>
                              {[c.governorate, c.city_area]
                                .filter(Boolean)
                                .join(" - ")}
                            </span>
                            {c.location_url && (
                              <a
                                href={c.location_url}
                                target="_blank"
                                rel="noreferrer"
                                title="فتح الموقع على الخريطة"
                                className="text-primary hover:opacity-80"
                              >
                                <MapPin className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                        {c.sales_rep_id ? repMap[c.sales_rep_id] ?? "—" : "—"}
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                        {formatNumber(c.current_balance, 2)} ج.م
                      </td>
                      <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditForm(c)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDelete(c.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
