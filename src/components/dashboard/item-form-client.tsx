"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ImagePlus,
  Layers,
  Lock,
  Package,
  Plus,
  Save,
  Star,
  Trash2,
  Truck,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { CATALOG_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn, formatNumber } from "@/lib/utils";
import type {
  Category,
  Contact,
  Item,
  ItemSupplier,
  ItemType,
  TaxRate,
  Unit,
  Warehouse,
} from "@/types/database";

interface BundleRowDraft {
  component_item_id: string;
  qty_per_bundle: string;
}

interface SupplierRowDraft {
  contact_id: string;
  supplier_code: string;
  is_preferred: boolean;
}

export function ItemFormClient({ itemId }: { itemId?: string }) {
  const router = useRouter();
  const { company, plan } = useCompany();
  const isEdit = Boolean(itemId);
  const isPro = plan?.code === "pro";

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [standardItems, setStandardItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Contact[]>([]);

  // Core fields
  const [itemType, setItemType] = useState<ItemType>("standard");
  const [code, setCode] = useState("");
  const [barcode, setBarcode] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [taxRateId, setTaxRateId] = useState("");
  const [isTaxExempt, setIsTaxExempt] = useState(false);

  // Prices & Stock
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [salePrice, setSalePrice] = useState("0");
  const [wholesalePrice, setWholesalePrice] = useState("0");
  const [minStock, setMinStock] = useState("0");

  // Direct Opening Stock & Storage
  const [defaultWarehouseId, setDefaultWarehouseId] = useState("");
  const [binLocation, setBinLocation] = useState("");
  const [openingQty, setOpeningQty] = useState("0");
  const [openingCost, setOpeningCost] = useState("0");

  // Image & Notes
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [notes, setNotes] = useState("");

  // Bundle Components
  const [bundleComponents, setBundleComponents] = useState<BundleRowDraft[]>([]);
  const [salePriceTouched, setSalePriceTouched] = useState(false);
  const [wholesalePriceTouched, setWholesalePriceTouched] = useState(false);

  // Item <-> suppliers
  const [supplierRows, setSupplierRows] = useState<SupplierRowDraft[]>([]);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();

    async function loadData() {
      if (!company) return;
      const [catRes, unitRes, taxRes, whRes, itemsRes, suppliersRes] =
        await Promise.all([
        supabase
          .from("categories")
          .select("*")
          .eq("company_id", company.id)
          .order("name_ar"),
        supabase
          .from("units")
          .select("*")
          .eq("company_id", company.id)
          .order("name_ar"),
        supabase
          .from("tax_rates")
          .select("*")
          .eq("company_id", company.id)
          .eq("is_active", true)
          .order("code"),
        supabase
          .from("warehouses")
          .select("*")
          .eq("company_id", company.id)
          .order("is_default", { ascending: false })
          .order("name_ar"),
        supabase
          .from("items")
          .select("*")
          .eq("company_id", company.id)
          .eq("item_type", "standard")
          .order("name_ar"),
        supabase
          .from("contacts")
          .select("*")
          .eq("company_id", company.id)
          .in("type", ["supplier", "both"])
          .eq("is_active", true)
          .order("name"),
      ]);

      if (!active) return;

      const loadedTaxRates = (taxRes.data ?? []) as TaxRate[];
      const loadedWarehouses = (whRes.data ?? []) as Warehouse[];
      const loadedStdItems = (itemsRes.data ?? []) as Item[];

      setCategories((catRes.data ?? []) as Category[]);
      setUnits((unitRes.data ?? []) as Unit[]);
      setTaxRates(loadedTaxRates);
      setWarehouses(loadedWarehouses);
      setStandardItems(loadedStdItems.filter((i) => i.id !== itemId));
      setSuppliers((suppliersRes.data ?? []) as Contact[]);

      if (itemId) {
        const [itemRes, compRes, supLinkRes] = await Promise.all([
          supabase.from("items").select("*").eq("id", itemId).single(),
          supabase
            .from("item_bundle_components")
            .select("*")
            .eq("bundle_item_id", itemId),
          supabase
            .from("item_suppliers")
            .select("*")
            .eq("item_id", itemId)
            .order("is_preferred", { ascending: false }),
        ]);

        if (!active) return;
        const loadedItem = (itemRes.data ?? null) as Item | null;
        if (loadedItem) {
          const it = loadedItem;
          setItemType(it.item_type ?? "standard");
          setCode(it.code);
          setBarcode(it.barcode ?? "");
          setNameAr(it.name_ar);
          setCategoryId(it.category_id ?? "");
          setUnitId(it.unit_id ?? "");
          setTaxRateId(it.tax_rate_id ?? "");
          setIsTaxExempt(it.is_tax_exempt);
          setPurchasePrice(String(it.purchase_price));
          setSalePrice(String(it.sale_price));
          setWholesalePrice(String(it.wholesale_price));
          setMinStock(String(it.min_stock));
          setDefaultWarehouseId(
            it.default_warehouse_id ?? loadedWarehouses[0]?.id ?? ""
          );
          setBinLocation(it.bin_location ?? "");
          setOpeningQty(String(it.current_stock));
          setOpeningCost(String(it.avg_cost || it.purchase_price));
          setImageUrl(it.image_url ?? "");
          setNotes(it.notes ?? "");
        }

        if (compRes.data) {
          const loadedComponents = compRes.data.map((c) => ({
            component_item_id: c.component_item_id as string,
            qty_per_bundle: String(c.qty_per_bundle),
          }));
          setBundleComponents(loadedComponents);

          // A saved bundle price that differs from the component sum was
          // edited manually; keep it and stop the automatic suggestion.
          if (loadedItem?.item_type === "bundle") {
            const compById = new Map(loadedStdItems.map((i) => [i.id, i]));
            const totals = loadedComponents.reduce(
              (acc, c) => {
                const comp = compById.get(c.component_item_id);
                const qty = Number(c.qty_per_bundle) || 0;
                if (!comp || qty <= 0) return acc;
                acc.sale += comp.sale_price * qty;
                acc.wholesale += comp.wholesale_price * qty;
                return acc;
              },
              { sale: 0, wholesale: 0 }
            );
            setSalePriceTouched(
              Math.abs(Number(loadedItem.sale_price) - totals.sale) > 0.005
            );
            setWholesalePriceTouched(
              Math.abs(Number(loadedItem.wholesale_price) - totals.wholesale) >
                0.005
            );
          }
        }

        if (supLinkRes.data) {
          setSupplierRows(
            (supLinkRes.data as ItemSupplier[]).map((s) => ({
              contact_id: s.contact_id,
              supplier_code: s.supplier_code ?? "",
              is_preferred: s.is_preferred,
            }))
          );
        }
      } else {
        setCode(`ITM-${String(loadedStdItems.length + 1).padStart(4, "0")}`);
        setTaxRateId(loadedTaxRates.find((t) => t.is_default)?.id ?? "");
        setDefaultWarehouseId(loadedWarehouses[0]?.id ?? "");
        // Company setting decides the default; taxes disabled => always exempt.
        const defaultTaxExempt =
          company.settings_json?.default_item_tax_exempt !== false;
        if (!company.tax_enabled || loadedTaxRates.length === 0) {
          setIsTaxExempt(true);
        } else {
          setIsTaxExempt(defaultTaxExempt);
        }
      }

      setLoading(false);
    }

    void loadData();
    return () => {
      active = false;
    };
  }, [company, itemId]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    setUploadingImage(true);
    setFeedback(null);

    const supabase = createClient();
    const ext = file.name.split(".").pop() || "png";
    const path = `${company.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("item-images")
      .upload(path, file, { upsert: true });

    if (error) {
      setUploadingImage(false);
      setFeedback("تعذّر رفع الصورة حالياً. يمكنك وضع رابط الصورة مباشرة بالأسفل.");
      return;
    }

    const { data: urlData } = supabase.storage
      .from("item-images")
      .getPublicUrl(path);
    setImageUrl(urlData.publicUrl);
    setUploadingImage(false);
  }

  function addBundleRow() {
    setBundleComponents((prev) => [
      ...prev,
      { component_item_id: "", qty_per_bundle: "1" },
    ]);
  }

  function removeBundleRow(index: number) {
    setBundleComponents((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateBundleRow(
    index: number,
    patch: Partial<BundleRowDraft>
  ) {
    setBundleComponents((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function addSupplierRow() {
    setSupplierRows((prev) => [
      ...prev,
      { contact_id: "", supplier_code: "", is_preferred: prev.length === 0 },
    ]);
  }

  function removeSupplierRow(index: number) {
    setSupplierRows((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateSupplierRow(
    index: number,
    patch: Partial<SupplierRowDraft>
  ) {
    setSupplierRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) {
          // keep a single preferred supplier
          return patch.is_preferred ? { ...row, is_preferred: false } : row;
        }
        return { ...row, ...patch };
      })
    );
  }

  // Bundle pricing: cost is derived; sale/wholesale are suggestions.
  const bundleTotals = (() => {
    let cost = 0;
    let sale = 0;
    let wholesale = 0;
    for (const row of bundleComponents) {
      const comp = standardItems.find((i) => i.id === row.component_item_id);
      const qty = Number(row.qty_per_bundle) || 0;
      if (!comp || qty <= 0) continue;
      cost += (comp.avg_cost || comp.purchase_price) * qty;
      sale += comp.sale_price * qty;
      wholesale += comp.wholesale_price * qty;
    }
    return { cost, sale, wholesale };
  })();

  // Suggested prices are derived; editing writes to state and marks it touched.
  const bundleSaleValue =
    itemType === "bundle" && !salePriceTouched
      ? bundleTotals.sale.toFixed(2)
      : salePrice;
  const bundleWholesaleValue =
    itemType === "bundle" && !wholesalePriceTouched
      ? bundleTotals.wholesale.toFixed(2)
      : wholesalePrice;

  function applyBundleSuggestions() {
    setSalePrice(bundleTotals.sale.toFixed(2));
    setWholesalePrice(bundleTotals.wholesale.toFixed(2));
    setSalePriceTouched(false);
    setWholesalePriceTouched(false);
  }

  // Compute live available sets if bundle
  const computedBundleSets = (() => {
    const valid = bundleComponents.filter(
      (b) => b.component_item_id && Number(b.qty_per_bundle) > 0
    );
    if (valid.length === 0) return 0;
    const counts = valid.map((b) => {
      const comp = standardItems.find((i) => i.id === b.component_item_id);
      if (!comp) return 0;
      return Math.floor(comp.current_stock / Number(b.qty_per_bundle));
    });
    return Math.min(...counts);
  })();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;
    setFeedback(null);

    if (itemType === "bundle" && !isPro) {
      setFeedback("نظام الأطقم والمكونات متاح للباقة المتقدمة فقط.");
      return;
    }

    const validComponents = bundleComponents.filter(
      (c) => c.component_item_id && Number(c.qty_per_bundle) > 0
    );
    if (itemType === "bundle" && validComponents.length === 0) {
      setFeedback("يرجى إضافة مكون واحد على الأقل داخل الطقم.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    const isBundle = itemType === "bundle";
    const effectivePurchasePrice = isBundle
      ? bundleTotals.cost
      : Number(purchasePrice) || 0;
    const effectiveSalePrice =
      isBundle && !salePriceTouched ? bundleTotals.sale : Number(salePrice) || 0;
    const effectiveWholesalePrice =
      isBundle && !wholesalePriceTouched
        ? bundleTotals.wholesale
        : Number(wholesalePrice) || 0;

    const payload = {
      company_id: company.id,
      code: code.trim(),
      barcode: barcode.trim() || null,
      name_ar: nameAr.trim(),
      item_type: itemType,
      category_id: categoryId || null,
      unit_id: unitId || null,
      tax_rate_id: isTaxExempt ? null : taxRateId || null,
      is_tax_exempt: isTaxExempt,
      purchase_price: effectivePurchasePrice,
      sale_price: effectiveSalePrice,
      wholesale_price: effectiveWholesalePrice,
      min_stock: Number(minStock) || 0,
      default_warehouse_id: defaultWarehouseId || null,
      bin_location: binLocation.trim() || null,
      image_url: imageUrl.trim() || null,
      notes: notes.trim() || null,
    };

    let savedId = itemId;

    if (isEdit && itemId) {
      const { error } = await supabase
        .from("items")
        .update(payload)
        .eq("id", itemId);
      if (error) {
        setSaving(false);
        setFeedback(error.message);
        return;
      }
    } else {
      const { data: inserted, error } = await supabase
        .from("items")
        .insert(payload)
        .select("id")
        .single();
      if (error || !inserted) {
        setSaving(false);
        setFeedback(
          error?.message.includes("row-level security")
            ? "لقد وصلت إلى الحد الأقصى للأصناف في باقتك الحالية."
            : error?.message ?? "تعذّر حفظ الصنف."
        );
        return;
      }
      savedId = inserted.id;
    }

    // Sync bundle components if Pro bundle
    if (savedId && itemType === "bundle" && isPro) {
      await supabase
        .from("item_bundle_components")
        .delete()
        .eq("bundle_item_id", savedId);

      const compPayload = validComponents.map((c) => ({
        company_id: company.id,
        bundle_item_id: savedId,
        component_item_id: c.component_item_id,
        qty_per_bundle: Number(c.qty_per_bundle) || 1,
      }));
      const { error: compErr } = await supabase
        .from("item_bundle_components")
        .insert(compPayload);
      if (compErr) {
        setSaving(false);
        setFeedback(compErr.message);
        return;
      }
    }

    // Apply direct opening stock on creation if > 0 (bundles never hold stock)
    if (!isEdit && savedId && itemType !== "bundle") {
      const qtyNum = Number(openingQty) || 0;
      const costNum = Number(openingCost) || effectivePurchasePrice || 0;
      if (qtyNum > 0) {
        const { error: opErr } = await supabase.rpc("set_item_opening_stock", {
          p_company_id: company.id,
          p_item_id: savedId,
          p_qty: qtyNum,
          p_unit_cost: costNum,
          p_warehouse_id: defaultWarehouseId || null,
          p_bin_location: binLocation.trim() || null,
        });
        if (opErr) {
          setSaving(false);
          setFeedback(opErr.message);
          return;
        }
      }
    }

    // Sync item <-> supplier links
    if (savedId) {
      const validSuppliers = supplierRows.filter((s) => s.contact_id);
      const { error: delSupErr } = await supabase
        .from("item_suppliers")
        .delete()
        .eq("item_id", savedId);
      if (delSupErr) {
        setSaving(false);
        setFeedback(delSupErr.message);
        return;
      }
      if (validSuppliers.length > 0) {
        const { error: supErr } = await supabase.from("item_suppliers").insert(
          validSuppliers.map((s) => ({
            company_id: company.id,
            item_id: savedId,
            contact_id: s.contact_id,
            supplier_code: s.supplier_code.trim() || null,
            is_preferred: s.is_preferred,
          }))
        );
        if (supErr) {
          setSaving(false);
          setFeedback(supErr.message);
          return;
        }
      }
    }

    setSaving(false);
    router.push("/dashboard/catalog/items");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={isEdit ? "تعديل بيانات الصنف" : "إضافة صنف جديد"}
        description="إدخال بيانات الصنف، التسعير، المخزن، رصيد أول المدة، الصورة، والمكونات"
        actions={
          <Link href="/dashboard/catalog/items">
            <Button variant="outline" size="sm">
              <ArrowRight className="h-4 w-4" />
              العودة لقائمة الأصناف
            </Button>
          </Link>
        }
      />

      <TabStrip tabs={CATALOG_TABS} />

      {feedback && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs font-semibold text-destructive">
          {feedback}
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            جاري تحميل بيانات النموذج...
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-12">
          {/* Main Column */}
          <div className="space-y-5 lg:col-span-8">
            {/* Item Type Switch (Standard vs Bundle - Pro feature visible to all) */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Layers className="h-4 w-4 text-primary" />
                    نوع الصنف
                  </CardTitle>
                  {!isPro && (
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Lock className="h-3 w-3" />
                      الأطقم: للباقة المتقدمة
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setItemType("standard")}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 text-start transition-all cursor-pointer",
                    itemType === "standard"
                      ? "border-primary bg-secondary/60"
                      : "border-border bg-card hover:bg-muted/40"
                  )}
                >
                  <Package className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-bold">صنف عادي (مفرد)</p>
                    <p className="text-xs text-muted-foreground">
                      صنف مستقل برصيد وتكلفة مباشرة في المخزن.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setItemType("bundle")}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 text-start transition-all cursor-pointer",
                    itemType === "bundle"
                      ? "border-primary bg-secondary/60"
                      : "border-border bg-card hover:bg-muted/40",
                    !isPro && "opacity-85"
                  )}
                >
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">طقم / مجموعة مكونات</p>
                      {!isPro && (
                        <Badge variant="outline" className="text-[10px]">
                          المتقدمة
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      صنف مكوّن من عدة قطع (يُباع طقم كامل أو قطع منفردة).
                    </p>
                  </div>
                </button>
              </CardContent>
            </Card>

            {/* Bundle Components Builder (Visible when bundle selected) */}
            {itemType === "bundle" && (
              <Card className="border-primary/30">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        مكونات الطقم (المجموعة)
                      </CardTitle>
                      <CardDescription>
                        أضف الأصناف المفردة المكونة لهذا الطقم والكمية المطلوبة من كل قطعة.
                      </CardDescription>
                    </div>
                    {isPro && (
                      <Badge variant="secondary" className="tabular-nums">
                        الأطقم المتاحة حالياً: {formatNumber(computedBundleSets, 0)}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!isPro ? (
                    <div className="rounded-xl border border-border bg-muted/50 p-4 text-xs leading-relaxed text-muted-foreground">
                      ميزة <strong>الأطقم والمكونات</strong> تتيح لك تعريف طقم
                      مكوّن من عدة قطع وحساب الأطقم المتاحة تلقائياً من أرصدة
                      القطع المفردة. متاحة في <strong>الباقة المتقدمة</strong>.
                    </div>
                  ) : (
                    <>
                      {bundleComponents.map((row, idx) => (
                        <div
                          key={idx}
                          className="grid gap-2 sm:grid-cols-12 items-end rounded-xl border border-border bg-background/60 p-3"
                        >
                          <div className="sm:col-span-7 space-y-1">
                            <Label>الصنف المكون *</Label>
                            <select
                              value={row.component_item_id}
                              onChange={(e) =>
                                updateBundleRow(idx, {
                                  component_item_id: e.target.value,
                                })
                              }
                              required
                              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                            >
                              <option value="">اختر قطعة مفردة...</option>
                              {standardItems.map((si) => (
                                <option key={si.id} value={si.id}>
                                  {si.name_ar} (متاح:{" "}
                                  {formatNumber(si.current_stock, 0)})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-3 space-y-1">
                            <Label>الكمية بالطقم</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0.01"
                              dir="ltr"
                              value={row.qty_per_bundle}
                              onChange={(e) =>
                                updateBundleRow(idx, {
                                  qty_per_bundle: e.target.value,
                                })
                              }
                              required
                            />
                          </div>
                          <div className="sm:col-span-2 flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => removeBundleRow(idx)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addBundleRow}
                      >
                        <Plus className="h-4 w-4" />
                        إضافة قطعة مكونة للطقم
                      </Button>

                      <div className="space-y-2 rounded-xl border border-primary/30 bg-secondary/50 p-3 text-xs">
                        <div className="grid gap-2 sm:grid-cols-3">
                          <div>
                            <span className="text-muted-foreground">سعر الشراء المحسوب: </span>
                            <span className="font-bold tabular-nums">
                              {formatNumber(bundleTotals.cost, 2)} ج.م
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">سعر البيع المقترح: </span>
                            <span className="font-bold tabular-nums">
                              {formatNumber(bundleTotals.sale, 2)} ج.م
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">سعر الجملة المقترح: </span>
                            <span className="font-bold tabular-nums">
                              {formatNumber(bundleTotals.wholesale, 2)} ج.م
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <p className="text-[11px] leading-relaxed text-muted-foreground">
                            سعر البيع والجملة قابلان للتعديل؛ التعديل اليدوي يوقف الاقتراح التلقائي.
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={applyBundleSuggestions}
                          >
                            تطبيق السعر والتكلفة
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Basic Info & Pricing */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">البيانات الأساسية والتسعير</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="code">كود الصنف *</Label>
                  <Input
                    id="code"
                    dir="ltr"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="barcode">الباركود</Label>
                  <Input
                    id="barcode"
                    dir="ltr"
                    placeholder="622..."
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nameAr">اسم الصنف *</Label>
                  <Input
                    id="nameAr"
                    placeholder="مثال: طقم خلاط 3 قطع إيطالي"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="categoryId">التصنيف</Label>
                  <select
                    id="categoryId"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">بدون تصنيف</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="unitId">الوحدة</Label>
                  <select
                    id="unitId"
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">اختر الوحدة</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="taxRateId">الضريبة</Label>
                  {company && !company.tax_enabled ? (
                    <div className="flex h-[var(--density-control-h)] items-center rounded-lg border border-dashed border-border bg-muted/40 px-3 text-xs text-muted-foreground">
                      الضرائب غير مفعّلة للشركة — الصنف معفى ضريبياً.
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select
                        id="taxRateId"
                        disabled={isTaxExempt}
                        value={taxRateId}
                        onChange={(e) => setTaxRateId(e.target.value)}
                        className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
                      >
                        <option value="">الافتراضي</option>
                        {taxRates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name_ar} ({t.rate}%)
                          </option>
                        ))}
                      </select>
                      <label className="flex shrink-0 items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isTaxExempt}
                          onChange={(e) => setIsTaxExempt(e.target.checked)}
                          className="accent-primary"
                        />
                        معفى
                      </label>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="purchasePrice">
                    سعر الشراء{itemType === "bundle" ? " (مجموع المكونات)" : ""}
                  </Label>
                  <Input
                    id="purchasePrice"
                    type="number"
                    step="0.01"
                    dir="ltr"
                    readOnly={itemType === "bundle"}
                    className={
                      itemType === "bundle"
                        ? "bg-muted/50 font-mono text-muted-foreground"
                        : undefined
                    }
                    value={itemType === "bundle" ? bundleTotals.cost.toFixed(2) : purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="salePrice">
                    سعر البيع (قطاعي){itemType === "bundle" ? " — يُقترح من المكونات" : ""}
                  </Label>
                  <Input
                    id="salePrice"
                    type="number"
                    step="0.01"
                    dir="ltr"
                    value={bundleSaleValue}
                    onChange={(e) => {
                      setSalePrice(e.target.value);
                      if (itemType === "bundle") setSalePriceTouched(true);
                    }}
                  />
                  {itemType === "bundle" && (
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      يمكنك تعديل السعر يدوياً؛ لن يعيد النظام اقتراحه تلقائياً بعد ذلك.
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wholesalePrice">
                    سعر الجملة{itemType === "bundle" ? " — يُقترح من المكونات" : ""}
                  </Label>
                  <Input
                    id="wholesalePrice"
                    type="number"
                    step="0.01"
                    dir="ltr"
                    value={bundleWholesaleValue}
                    onChange={(e) => {
                      setWholesalePrice(e.target.value);
                      if (itemType === "bundle") setWholesalePriceTouched(true);
                    }}
                  />
                  {itemType === "bundle" && (
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      يمكنك تعديل سعر الجملة يدوياً بشكل مستقل عن سعر البيع.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="minStock">حد التنبيه للنواقص</Label>
                  <Input
                    id="minStock"
                    type="number"
                    step="0.01"
                    dir="ltr"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Warehouse & Direct Opening Stock */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <WarehouseIcon className="h-4 w-4 text-primary" />
                  التخزين ورصيد أول المدة المباشر
                </CardTitle>
                <CardDescription>
                  حدد المخزن ومكان التخزين والكمية الافتتاحية ليتم ترحيلها تلقائياً عند الحفظ.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="warehouseId">المخزن الافتراضي</Label>
                  <select
                    id="warehouseId"
                    value={defaultWarehouseId}
                    onChange={(e) => setDefaultWarehouseId(e.target.value)}
                    className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">المخزن الرئيسي</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="binLocation">مكان التخزين (الرف / الممر)</Label>
                  <Input
                    id="binLocation"
                    placeholder="مثال: ممر B - رف 3"
                    value={binLocation}
                    onChange={(e) => setBinLocation(e.target.value)}
                  />
                </div>

                {!isEdit && itemType !== "bundle" && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="openingQty">رصيد أول المدة (الكمية)</Label>
                      <Input
                        id="openingQty"
                        type="number"
                        step="0.001"
                        min="0"
                        dir="ltr"
                        value={openingQty}
                        onChange={(e) => setOpeningQty(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="openingCost">تكلفة الوحدة الافتتاحية</Label>
                      <Input
                        id="openingCost"
                        type="number"
                        step="0.01"
                        min="0"
                        dir="ltr"
                        value={openingCost}
                        onChange={(e) => setOpeningCost(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {itemType === "bundle" && (
                  <div className="rounded-xl border border-primary/30 bg-secondary/50 p-3 text-xs leading-relaxed text-secondary-foreground sm:col-span-2">
                    الطقم لا يملك رصيداً افتتاحياً؛ رصيده المتاح يُحسب تلقائياً من
                    أرصدة مكوناته، وتكلفته تُحسب من المكونات، وسعر بيعه يُقترح منها
                    ويمكن تعديله يدوياً.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Item <-> Suppliers */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Truck className="h-4 w-4 text-primary" />
                  الموردون
                </CardTitle>
                <CardDescription>
                  اربط الصنف بمورد واحد أو أكثر، مع كود المورد لديه وتحديد المورد المفضل.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {suppliers.length === 0 ? (
                  <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    لا يوجد موردون مسجلون بعد. أضف الموردين من صفحة الجهات أولاً.
                  </div>
                ) : (
                  <>
                    {supplierRows.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid gap-2 sm:grid-cols-12 items-end rounded-xl border border-border bg-background/60 p-3"
                      >
                        <div className="sm:col-span-6 space-y-1">
                          <Label>المورد *</Label>
                          <select
                            value={row.contact_id}
                            onChange={(e) =>
                              updateSupplierRow(idx, { contact_id: e.target.value })
                            }
                            required
                            className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
                          >
                            <option value="">اختر المورد...</option>
                            {suppliers
                              .filter(
                                (s) =>
                                  s.id === row.contact_id ||
                                  !supplierRows.some(
                                    (r, rIdx) => rIdx !== idx && r.contact_id === s.id
                                  )
                              )
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <Label>كود المورد</Label>
                          <Input
                            dir="ltr"
                            placeholder="SUP-001"
                            value={row.supplier_code}
                            onChange={(e) =>
                              updateSupplierRow(idx, { supplier_code: e.target.value })
                            }
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.is_preferred}
                              onChange={(e) =>
                                updateSupplierRow(idx, {
                                  is_preferred: e.target.checked,
                                })
                              }
                              className="accent-primary"
                            />
                            <Star className="h-3.5 w-3.5 text-amber-500" />
                            مفضل
                          </label>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => removeSupplierRow(idx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addSupplierRow}
                    >
                      <Plus className="h-4 w-4" />
                      ربط مورد آخر
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Side Column: Image, Notes & Submit */}
          <div className="space-y-5 lg:col-span-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImagePlus className="h-4 w-4 text-primary" />
                  صورة المنتج والملاحظات
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt={nameAr || "صورة الصنف"}
                      className="mb-3 h-36 w-full rounded-lg object-contain"
                    />
                  ) : (
                    <ImagePlus className="mb-2 h-8 w-8 text-muted-foreground" />
                  )}

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted">
                    <span>
                      {uploadingImage ? "جاري الرفع..." : "رفع صورة من الجهاز"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="imageUrl">أو رابط الصورة (URL)</Label>
                  <Input
                    id="imageUrl"
                    dir="ltr"
                    placeholder="https://..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="notes">ملاحظات على المنتج</Label>
                  <textarea
                    id="notes"
                    rows={4}
                    placeholder="مواصفات الصنف، بلد المنشأ، الضمان..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </CardContent>
            </Card>

            <Button
              type="submit"
              size="lg"
              className="w-full rounded-xl"
              disabled={saving || uploadingImage}
            >
              <Save className="h-4 w-4" />
              {saving
                ? "جاري الحفظ..."
                : isEdit
                ? "حفظ التعديلات"
                : "حفظ الصنف والرصيد"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
