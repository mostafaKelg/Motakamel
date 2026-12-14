"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  Printer,
  Save,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  PURCHASES_TABS,
  SALES_TABS,
} from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type {
  Contact,
  Invoice,
  InvoiceItem,
  InvoiceType,
  Item,
  Safe,
  SalesRep,
  TaxMode,
  TaxRate,
  Warehouse,
} from "@/types/database";

const INVOICE_TYPE_TITLES: Record<InvoiceType, string> = {
  sale: "فاتورة مبيعات",
  sale_return: "مرتجع مبيعات",
  quote: "عرض سعر",
  purchase: "فاتورة مشتريات",
  purchase_return: "مرتجع مشتريات",
  purchase_order: "إذن شراء",
};

interface LineDraft {
  item_id: string;
  item_name: string;
  item_code: string;
  unit_id: string | null;
  qty: number;
  unit_price: number;
  discount_amount: number;
  tax_rate_id: string | null;
  tax_rate: number;
}

export function InvoiceEditorClient({
  invoiceType,
  invoiceId,
}: {
  invoiceType: InvoiceType;
  invoiceId?: string;
}) {
  const router = useRouter();
  const { company, plan } = useCompany();
  const isPaid = plan ? plan.code !== "free" : false;
  const isSaleSide =
    invoiceType === "sale" ||
    invoiceType === "sale_return" ||
    invoiceType === "quote";
  const isOperational =
    invoiceType !== "quote" && invoiceType !== "purchase_order";
  const isReturn =
    invoiceType === "sale_return" || invoiceType === "purchase_return";

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Item[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [safes, setSafes] = useState<Safe[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [recentContactInvoices, setRecentContactInvoices] = useState<Invoice[]>([]);

  // Form state
  const [invoiceDate, setInvoiceDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [contactId, setContactId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [safeId, setSafeId] = useState("");
  const [salesRepId, setSalesRepId] = useState("");
  const [brokerContactId, setBrokerContactId] = useState("");
  const [taxMode, setTaxMode] = useState<TaxMode>("exclusive");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [extraAmount, setExtraAmount] = useState("0");
  const [whtRate, setWhtRate] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([]);

  const [itemQuery, setItemQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const successTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const companyId = company.id;
    const defaultTaxMode = company.default_tax_mode;
    const supabase = createClient();

    async function loadDeps() {
      const [itemsRes, contactsRes, whRes, safeRes, taxRes, repsRes] =
        await Promise.all([
          supabase
            .from("items")
            .select("*")
            .eq("company_id", companyId)
            .eq("is_active", true)
            .order("name_ar"),
          supabase
            .from("contacts")
            .select("*")
            .eq("company_id", companyId)
            .eq("is_active", true)
            .order("name"),
          supabase
            .from("warehouses")
            .select("*")
            .eq("company_id", companyId)
            .order("is_default", { ascending: false }),
          supabase
            .from("safes")
            .select("*")
            .eq("company_id", companyId)
            .order("is_default", { ascending: false }),
          supabase
            .from("tax_rates")
            .select("*")
            .eq("company_id", companyId)
            .eq("is_active", true)
            .order("code"),
          supabase
            .from("sales_reps")
            .select("*")
            .eq("company_id", companyId)
            .order("name"),
        ]);

      if (!active) return;

      const loadedItems = (itemsRes.data ?? []) as Item[];
      setItems(loadedItems);
      setContacts((contactsRes.data ?? []) as Contact[]);
      const whList = (whRes.data ?? []) as Warehouse[];
      setWarehouses(whList);
      const safeList = (safeRes.data ?? []) as Safe[];
      setSafes(safeList);
      setTaxRates((taxRes.data ?? []) as TaxRate[]);
      setSalesReps((repsRes.data ?? []) as SalesRep[]);

      if (invoiceId) {
        const [invRes, invItemsRes] = await Promise.all([
          supabase.from("invoices").select("*").eq("id", invoiceId).single(),
          supabase
            .from("invoice_items")
            .select("*")
            .eq("invoice_id", invoiceId)
            .order("sort_order"),
        ]);
        if (!active) return;
        if (invRes.data) {
          const inv = invRes.data as Invoice;
          setInvoiceDate(inv.invoice_date);
          setContactId(inv.contact_id ?? "");
          setWarehouseId(inv.warehouse_id ?? whList[0]?.id ?? "");
          setSafeId(inv.safe_id ?? safeList[0]?.id ?? "");
          setSalesRepId(inv.sales_rep_id ?? "");
          setBrokerContactId(inv.broker_contact_id ?? "");
          setTaxMode(inv.tax_mode);
          setDiscountAmount(String(inv.discount_amount));
          setExtraAmount(String(inv.extra_amount));
          setWhtRate(String(inv.wht_rate));
          setPaidAmount(String(inv.paid_amount));
          setNotes(inv.notes ?? "");
        }
        if (invItemsRes.data) {
          const itemMap = Object.fromEntries(loadedItems.map((i) => [i.id, i]));
          setLines(
            (invItemsRes.data as InvoiceItem[]).map((li) => ({
              item_id: li.item_id,
              item_name: itemMap[li.item_id]?.name_ar ?? "صنف",
              item_code: itemMap[li.item_id]?.code ?? "",
              unit_id: li.unit_id,
              qty: Number(li.qty),
              unit_price: Number(li.unit_price),
              discount_amount: Number(li.discount_amount),
              tax_rate_id: li.tax_rate_id,
              tax_rate: Number(li.tax_rate),
            }))
          );
        }
      } else {
        setWarehouseId(whList[0]?.id ?? "");
        setSafeId(safeList[0]?.id ?? "");
        setTaxMode(defaultTaxMode);
      }
      setLoading(false);
    }

    void loadDeps();
    return () => {
      active = false;
    };
  }, [company, invoiceId]);

  // Load recent transactions for selected contact
  useEffect(() => {
    if (!company || !contactId) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("invoices")
      .select("*")
      .eq("company_id", company.id)
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false })
      .limit(4)
      .then(({ data }) => {
        if (active && data) setRecentContactInvoices(data as Invoice[]);
      });
    return () => {
      active = false;
    };
  }, [company, contactId]);

  const taxMap = useMemo(
    () => Object.fromEntries(taxRates.map((t) => [t.id, t])),
    [taxRates]
  );

  function clearFormError() {
    setFormError(null);
  }

  function showSuccess(message: string) {
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
    }
    setSuccessMessage(message);
    successTimerRef.current = window.setTimeout(() => {
      setSuccessMessage(null);
      successTimerRef.current = null;
    }, 5000);
  }

  function addItemToLines(item: Item) {
    clearFormError();
    const defaultVat = taxRates.find((t) => t.is_default && t.tax_type === "vat");
    const itemTax =
      company?.tax_enabled && !item.is_tax_exempt
        ? item.tax_rate_id
          ? taxMap[item.tax_rate_id]
          : defaultVat
        : undefined;

    const unitPrice = isSaleSide ? item.sale_price : item.purchase_price;

    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.item_id === item.id);
      if (existingIdx !== -1) {
        return prev.map((l, idx) =>
          idx === existingIdx ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [
        ...prev,
        {
          item_id: item.id,
          item_name: item.name_ar,
          item_code: item.code,
          unit_id: item.unit_id,
          qty: 1,
          unit_price: Number(unitPrice) || 0,
          discount_amount: 0,
          tax_rate_id: itemTax?.id ?? null,
          tax_rate: itemTax ? Number(itemTax.rate) : 0,
        },
      ];
    });
    setItemQuery("");
  }

  function handleBarcodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = itemQuery.trim().toLowerCase();
    if (!q) return;
    const exact = items.find(
      (i) =>
        i.barcode?.toLowerCase() === q ||
        i.code.toLowerCase() === q ||
        i.name_ar.toLowerCase() === q
    );
    if (exact) {
      addItemToLines(exact);
    } else {
      const firstMatch = items.find((i) =>
        i.name_ar.toLowerCase().includes(q)
      );
      if (firstMatch) addItemToLines(firstMatch);
    }
  }

  function updateLine(index: number, patch: Partial<LineDraft>) {
    clearFormError();
    setLines((prev) =>
      prev.map((l, idx) => (idx === index ? { ...l, ...patch } : l))
    );
  }

  function removeLine(index: number) {
    clearFormError();
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  }

  // Live Totals Calculation
  const totals = useMemo(() => {
    const computedLines = lines.map((l) => {
      const gross = Math.max(l.qty * l.unit_price - l.discount_amount, 0);
      let net = gross;
      let tax = 0;
      let total = gross;

      if (taxMode === "inclusive" && l.tax_rate > 0) {
        net = gross / (1 + l.tax_rate / 100);
        tax = gross - net;
        total = gross;
      } else if (l.tax_rate > 0) {
        net = gross;
        tax = net * (l.tax_rate / 100);
        total = net + tax;
      }

      return { ...l, net, tax, total };
    });

    const subtotal = computedLines.reduce((sum, l) => sum + l.net, 0);
    const totalTax = computedLines.reduce((sum, l) => sum + l.tax, 0);

    const disc = Number(discountAmount) || 0;
    const extra = Number(extraAmount) || 0;
    const whtPct = isReturn ? 0 : Number(whtRate) || 0;
    const whtAmount = Math.max(subtotal - disc, 0) * (whtPct / 100);
    const grandTotal = Math.max(
      subtotal - disc + extra + totalTax - whtAmount,
      0
    );
    const paid = Number(paidAmount) || 0;
    const remaining = grandTotal - paid;

    return {
      computedLines,
      subtotal,
      totalTax,
      whtAmount,
      grandTotal,
      paid,
      remaining,
    };
  }, [lines, taxMode, discountAmount, extraAmount, whtRate, paidAmount, isReturn]);

  async function handleSave(action: "new" | "print" | "close") {
    if (!company) return;
    setFormError(null);
    setSuccessMessage(null);
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }

    if (lines.length === 0) {
      setFormError("يرجى إضافة صنف واحد على الأقل إلى الفاتورة.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    const payload = {
      company_id: company.id,
      invoice_id: invoiceId ?? null,
      invoice_type: invoiceType,
      status: "posted",
      invoice_date: invoiceDate,
      contact_id: contactId || null,
      warehouse_id: warehouseId || null,
      safe_id: safeId || null,
      sales_rep_id: isPaid ? salesRepId || null : null,
      broker_contact_id: isPaid ? brokerContactId || null : null,
      tax_mode: taxMode,
      discount_amount: Number(discountAmount) || 0,
      extra_amount: Number(extraAmount) || 0,
      wht_rate: isReturn ? 0 : Number(whtRate) || 0,
      paid_amount: isOperational ? Number(paidAmount) || 0 : 0,
      notes: notes.trim() || null,
      items: lines.map((l) => ({
        item_id: l.item_id,
        unit_id: l.unit_id,
        qty: l.qty,
        unit_price: l.unit_price,
        discount_amount: l.discount_amount,
        tax_rate_id: l.tax_rate_id,
        tax_rate: l.tax_rate,
      })),
    };

    const { data, error } = await supabase.rpc("save_invoice_rpc", {
      p_payload: payload,
    });
    setSaving(false);

    if (error || !data) {
      setFormError(error?.message ?? "تعذّر حفظ الفاتورة.");
      return;
    }

    const saved = data as Invoice;

    if (action === "print") {
      router.push(`/dashboard/invoices/${saved.id}/print`);
      return;
    }

    if (action === "new") {
      setLines([]);
      setDiscountAmount("0");
      setExtraAmount("0");
      setWhtRate("0");
      setPaidAmount("0");
      setNotes("");
      showSuccess(`تم حفظ المستند رقم ${saved.invoice_no} بنجاح.`);
      return;
    }

    router.push(isSaleSide ? "/dashboard/sales" : "/dashboard/purchases");
    router.refresh();
  }

  const filteredContacts = contacts.filter((c) => {
    if (isSaleSide) return c.type === "customer" || c.type === "both";
    return c.type === "supplier" || c.type === "both";
  });

  const brokerContacts = contacts.filter((c) => c.is_technician);
  const selectedContact = contacts.find((c) => c.id === contactId);

  const searchSuggestions = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    if (!q) return [];
    return items
      .filter(
        (i) =>
          i.name_ar.toLowerCase().includes(q) ||
          i.code.toLowerCase().includes(q) ||
          (i.barcode ?? "").toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [items, itemQuery]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          invoiceId
            ? `تعديل ${INVOICE_TYPE_TITLES[invoiceType]}`
            : INVOICE_TYPE_TITLES[invoiceType]
        }
        description="تسجيل سريع للبنود مع الترحيل التلقائي للمخزون والضرائب والقيود"
      />

      <TabStrip tabs={isSaleSide ? SALES_TABS : PURCHASES_TABS} />

      {formError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{successMessage}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            جاري تجهيز شاشة الفاتورة...
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Main Invoice Area */}
          <div className="space-y-4 lg:col-span-9">
            {/* Header Controls */}
            <Card>
              <CardContent className="grid gap-3 p-4 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="invContact">
                    {isSaleSide ? "العميل" : "المورد"}
                  </Label>
                  <select
                    id="invContact"
                    value={contactId}
                    onChange={(e) => {
                      setContactId(e.target.value);
                      clearFormError();
                    }}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isSaleSide ? "عميل نقدي مباشر" : "مورد نقدي مباشر"}
                    </option>
                    {filteredContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="invWarehouse">المخزن</Label>
                  <select
                    id="invWarehouse"
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="invDate">التاريخ</Label>
                  <Input
                    id="invDate"
                    type="date"
                    dir="ltr"
                    value={invoiceDate}
                    onChange={(e) => {
                      setInvoiceDate(e.target.value);
                      clearFormError();
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="invTaxMode">حساب الضريبة</Label>
                  <select
                    id="invTaxMode"
                    value={taxMode}
                    onChange={(e) => {
                      setTaxMode(e.target.value as TaxMode);
                      clearFormError();
                    }}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="exclusive">غير شامل الضريبة</option>
                    <option value="inclusive">شامل الضريبة</option>
                  </select>
                </div>

                {isPaid && isSaleSide && (
                  <>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="invRep">مندوب المبيعات (اختياري)</Label>
                      <select
                        id="invRep"
                        value={salesRepId}
                        onChange={(e) => setSalesRepId(e.target.value)}
                        className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                      >
                        <option value="">بدون مندوب</option>
                        {salesReps.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="invBroker">وسيط بعمولة (اختياري)</Label>
                      <select
                        id="invBroker"
                        value={brokerContactId}
                        onChange={(e) => setBrokerContactId(e.target.value)}
                        className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                      >
                        <option value="">بدون وسيط</option>
                        {brokerContacts.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.commission_rate}%)
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Barcode / Quick Item Add */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <form onSubmit={handleBarcodeSubmit} className="relative">
                  <Barcode className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
                  <Input
                    placeholder="امسح الباركود أو اكتب اسم الصنف أو الكود ثم اضغط Enter..."
                    value={itemQuery}
                    onChange={(e) => setItemQuery(e.target.value)}
                    className="pr-9"
                  />
                  {searchSuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full rounded-xl border border-border bg-popover p-1 shadow-lg">
                      {searchSuggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => addItemToLines(item)}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs hover:bg-muted cursor-pointer"
                        >
                          <span className="font-semibold">
                            {item.name_ar}{" "}
                            <span className="text-muted-foreground">
                              ({item.code})
                            </span>
                          </span>
                          <span className="font-bold text-primary tabular-nums">
                            {formatNumber(
                              isSaleSide ? item.sale_price : item.purchase_price,
                              2
                            )}{" "}
                            ج.م
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </form>

                {/* Lines Table */}
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-muted text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">الصنف</th>
                        <th className="px-2 py-2 w-24">الكمية</th>
                        <th className="px-2 py-2 w-28">السعر</th>
                        <th className="px-2 py-2 w-24">الخصم</th>
                        <th className="px-2 py-2 w-32">الضريبة</th>
                        <th className="px-3 py-2">الإجمالي</th>
                        <th className="px-2 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {totals.computedLines.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-xs text-muted-foreground"
                          >
                            ابدأ بإضافة الأصناف عبر شريط البحث أو الباركود بالأعلى.
                          </td>
                        </tr>
                      ) : (
                        totals.computedLines.map((line, idx) => (
                          <tr key={`${line.item_id}-${idx}`}>
                            <td className="px-3 py-2">
                              <div className="font-semibold">{line.item_name}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {line.item_code}
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0.01"
                                dir="ltr"
                                value={line.qty}
                                onChange={(e) =>
                                  updateLine(idx, {
                                    qty: Math.max(Number(e.target.value) || 0, 0.01),
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                dir="ltr"
                                value={line.unit_price}
                                onChange={(e) =>
                                  updateLine(idx, {
                                    unit_price: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                dir="ltr"
                                value={line.discount_amount}
                                onChange={(e) =>
                                  updateLine(idx, {
                                    discount_amount: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <select
                                value={line.tax_rate_id ?? ""}
                                onChange={(e) => {
                                  const t = taxMap[e.target.value];
                                  updateLine(idx, {
                                    tax_rate_id: t?.id ?? null,
                                    tax_rate: t ? Number(t.rate) : 0,
                                  });
                                }}
                                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">معفى (0%)</option>
                                {taxRates
                                  .filter((t) => t.tax_type !== "wht")
                                  .map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.code} ({t.rate}%)
                                    </option>
                                  ))}
                              </select>
                            </td>
                            <td className="px-3 py-2 font-bold tabular-nums">
                              {formatNumber(line.total, 2)} ج.م
                            </td>
                            <td className="px-2 py-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => removeLine(idx)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Bottom Summary & Actions */}
            <Card>
              <CardContent className="grid gap-5 p-4 sm:grid-cols-12">
                <div className="space-y-3 sm:col-span-6">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>خصم على الفاتورة</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={discountAmount}
                        onChange={(e) => {
                          setDiscountAmount(e.target.value);
                          clearFormError();
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>مصاريف إضافية / شحن</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={extraAmount}
                        onChange={(e) => {
                          setExtraAmount(e.target.value);
                          clearFormError();
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>ضريبة الخصم والتحصيل (%)</Label>
                      <select
                        value={whtRate}
                        disabled={isReturn}
                        onChange={(e) => {
                          setWhtRate(e.target.value);
                          clearFormError();
                        }}
                        className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                      >
                        <option value="0">بدون خصم وتحصيل (0%)</option>
                        <option value="1">توريدات (1%)</option>
                        <option value="3">خدمات (3%)</option>
                      </select>
                    </div>
                    {isOperational && (
                      <div className="space-y-1">
                        <Label>الخزينة / البنك</Label>
                        <select
                          value={safeId}
                          onChange={(e) => setSafeId(e.target.value)}
                          className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                        >
                          {safes.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name_ar}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label>ملاحظات</Label>
                    <Input
                      placeholder="ملاحظات على الفاتورة..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/30 p-4 sm:col-span-6 space-y-3">
                  <div className="space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">الصافي قبل الضريبة:</span>
                      <span className="font-semibold">
                        {formatNumber(totals.subtotal, 2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">ضريبة القيمة المضافة:</span>
                      <span className="font-semibold">
                        {formatNumber(totals.totalTax, 2)} ج.م
                      </span>
                    </div>
                    {totals.whtAmount > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ضريبة خصم وتحصيل:</span>
                        <span className="font-semibold text-destructive">
                          -{formatNumber(totals.whtAmount, 2)} ج.م
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 text-lg font-extrabold text-primary">
                      <span>الإجمالي النهائي:</span>
                      <span>{formatNumber(totals.grandTotal, 2)} ج.م</span>
                    </div>
                  </div>

                  {isOperational && (
                    <div className="grid grid-cols-2 gap-2 items-end border-t border-border pt-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">المدفوع</Label>
                          <button
                            type="button"
                            onClick={() => {
                              setPaidAmount(totals.grandTotal.toFixed(2));
                              clearFormError();
                            }}
                            className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                          >
                            بالكامل
                          </button>
                        </div>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          dir="ltr"
                          value={paidAmount}
                          onChange={(e) => {
                            setPaidAmount(e.target.value);
                            clearFormError();
                          }}
                          className="h-9 tabular-nums"
                        />
                      </div>
                      <div className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">المتبقي: </span>
                        <strong className="tabular-nums text-foreground">
                          {formatNumber(totals.remaining, 2)} ج.م
                        </strong>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave("new")}
                      className="text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      حفظ وجديد
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={saving}
                      onClick={() => handleSave("print")}
                      className="text-xs"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      حفظ وطباعة
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => handleSave("close")}
                      className="text-xs"
                    >
                      حفظ وإغلاق
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Side Contact Panel (Balance & Recent Transactions - Dexef Style) */}
          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <UserCheck className="h-4 w-4 text-primary" />
                  بيانات الجهة والتعاملات
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {selectedContact ? (
                  <>
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="font-bold text-sm">{selectedContact.name}</p>
                      <p className="mt-1 text-muted-foreground">
                        الرصيد الحالي:
                      </p>
                      <p className="text-xl font-extrabold text-primary tabular-nums">
                        {formatNumber(selectedContact.current_balance, 2)} ج.م
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-bold text-muted-foreground">
                        آخر التعاملات:
                      </p>
                      {recentContactInvoices.length === 0 ? (
                        <p className="text-muted-foreground">
                          لا توجد فواتير سابقة.
                        </p>
                      ) : (
                        <div className="divide-y divide-border rounded-lg border border-border">
                          {recentContactInvoices.map((ri) => (
                            <div
                              key={ri.id}
                              className="flex items-center justify-between p-2"
                            >
                              <div>
                                <p className="font-semibold">{ri.invoice_no}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  {ri.invoice_date}
                                </p>
                              </div>
                              <Badge variant="secondary" className="tabular-nums">
                                {formatNumber(ri.total_amount, 0)} ج.م
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-muted-foreground leading-relaxed">
                    اختر عميلاً أو مورداً لعرض رصيده الحالي وآخر تعاملاته
                    مباشرة أثناء إعداد الفاتورة.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}