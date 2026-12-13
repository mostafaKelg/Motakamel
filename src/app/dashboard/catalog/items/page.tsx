"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, Layers, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { ExcelImportButton } from "@/components/dashboard/excel-import-button";
import { PageHeader } from "@/components/dashboard/page-header";
import { CATALOG_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils";
import type {
  Category,
  Item,
  ItemBundleComponent,
  Unit,
} from "@/types/database";

export default function ItemsPage() {
  const { company } = useCompany();
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [bundleComponents, setBundleComponents] = useState<ItemBundleComponent[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | "standard" | "bundle">("");
  const [sortBy, setSortBy] = useState<
    "newest" | "name" | "code" | "price_asc" | "price_desc" | "stock_asc" | "stock_desc"
  >("newest");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [archiveFilter, setArchiveFilter] = useState<"active" | "archived" | "all">("active");
  const [stockOp, setStockOp] = useState<"" | "gt" | "lt" | "eq">("");
  const [stockValue, setStockValue] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState(false);

  const loadAll = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const [itemsRes, catRes, unitRes, bundleRes] = await Promise.all([
      supabase
        .from("items")
        .select("*")
        .eq("company_id", company.id)
        .order("created_at", { ascending: false }),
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
        .from("item_bundle_components")
        .select("*")
        .eq("company_id", company.id),
    ]);
    if (itemsRes.data) setItems(itemsRes.data as Item[]);
    if (catRes.data) setCategories(catRes.data as Category[]);
    if (unitRes.data) setUnits(unitRes.data as Unit[]);
    if (bundleRes.data) setBundleComponents(bundleRes.data as ItemBundleComponent[]);
    setLoading(false);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const companyId = company.id;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("items")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("categories")
        .select("*")
        .eq("company_id", companyId)
        .order("name_ar"),
      supabase
        .from("units")
        .select("*")
        .eq("company_id", companyId)
        .order("name_ar"),
      supabase
        .from("item_bundle_components")
        .select("*")
        .eq("company_id", companyId),
    ]).then(([itemsRes, catRes, unitRes, bundleRes]) => {
      if (!active) return;
      if (itemsRes.data) setItems(itemsRes.data as Item[]);
      if (catRes.data) setCategories(catRes.data as Category[]);
      if (unitRes.data) setUnits(unitRes.data as Unit[]);
      if (bundleRes.data) setBundleComponents(bundleRes.data as ItemBundleComponent[]);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [company]);

  function showFeedback(message: string, isError = false) {
    setFeedback(message);
    setFeedbackError(isError);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from("items").delete().eq("id", target.id);
    setPendingDelete(null);
    setBusy(false);
    if (error) {
      // 23503 = قيود مفاتيح أجنبية: الصنف مرتبط بفواتير أو حركات
      if (error.code === "23503") {
        showFeedback(
          "لا يمكن حذف الصنف لوجود فواتير أو حركات عليه، يمكنك أرشفته.",
          true
        );
      } else {
        console.error("delete item failed", error);
        showFeedback("تعذّر حذف الصنف، يُرجى المحاولة مرة أخرى.", true);
      }
      return;
    }
    showFeedback(`تم حذف الصنف «${target.name_ar}».`);
    await loadAll();
  }

  async function toggleArchive(item: Item) {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("items")
      .update({ is_active: !item.is_active })
      .eq("id", item.id);
    setBusy(false);
    if (error) {
      console.error("toggle archive failed", error);
      showFeedback("تعذّر تحديث حالة الصنف، يُرجى المحاولة مرة أخرى.", true);
      return;
    }
    showFeedback(
      item.is_active
        ? `تمت أرشفة الصنف «${item.name_ar}».`
        : `تم تفعيل الصنف «${item.name_ar}».`
    );
    await loadAll();
  }

  async function handleExcelImport(rows: Record<string, unknown>[]) {
    if (!company) return;
    const supabase = createClient();
    const payload = rows
      .map((r, idx) => ({
        company_id: company.id,
        code: String(r["كود الصنف"] || r["code"] || `IMP-${Date.now()}-${idx}`).trim(),
        barcode: String(r["الباركود"] || r["barcode"] || "").trim() || null,
        name_ar: String(r["اسم الصنف"] || r["name_ar"] || r["name"] || "").trim(),
        purchase_price: Number(r["سعر الشراء"] || r["purchase_price"] || 0) || 0,
        sale_price: Number(r["سعر البيع"] || r["sale_price"] || 0) || 0,
        wholesale_price: Number(r["سعر الجملة"] || r["wholesale_price"] || 0) || 0,
        min_stock: Number(r["حد الطلب"] || r["min_stock"] || 0) || 0,
      }))
      .filter((r) => r.name_ar.length > 0);

    if (payload.length === 0) {
      setFeedback("لم يتم العثور على صفوف صالحة تحتوي على «اسم الصنف».");
      return;
    }

    const { error } = await supabase.from("items").insert(payload);
    if (error) {
      setFeedback("تعذّر استيراد بعض الأصناف (تحقق من عدم تكرار الكود أو حد الباقة).");
      return;
    }
    setFeedback(`تم استيراد ${payload.length} صنف بنجاح.`);
    await loadAll();
  }

  const itemMap = Object.fromEntries(items.map((i) => [i.id, i]));
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name_ar]));
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u.name_ar]));

  function getDisplayStock(item: Item): number {
    if (item.item_type !== "bundle") return item.current_stock;
    const comps = bundleComponents.filter((b) => b.bundle_item_id === item.id);
    if (comps.length === 0) return 0;
    const counts = comps.map((b) => {
      const compItem = itemMap[b.component_item_id];
      if (!compItem || b.qty_per_bundle <= 0) return 0;
      return Math.floor(compItem.current_stock / b.qty_per_bundle);
    });
    return Math.min(...counts);
  }

  const filtered = items
    .filter((it) => {
      if (archiveFilter === "active" && !it.is_active) return false;
      if (archiveFilter === "archived" && it.is_active) return false;
      const q = search.trim().toLowerCase();
      if (categoryFilter) {
        if (categoryFilter === "__none__") {
          if (it.category_id) return false;
        } else if (it.category_id !== categoryFilter) {
          return false;
        }
      }
      if (typeFilter && it.item_type !== typeFilter) return false;
      if (lowStockOnly && getDisplayStock(it) > it.min_stock) return false;
      if (stockOp && stockValue !== "") {
        const limit = Number(stockValue);
        if (Number.isFinite(limit)) {
          const stock = getDisplayStock(it);
          if (stockOp === "gt" && !(stock > limit)) return false;
          if (stockOp === "lt" && !(stock < limit)) return false;
          if (stockOp === "eq" && !(stock === limit)) return false;
        }
      }
      if (!q) return true;
      return (
        it.name_ar.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        (it.barcode ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name_ar.localeCompare(b.name_ar, "ar");
        case "code":
          return a.code.localeCompare(b.code);
        case "price_asc":
          return a.sale_price - b.sale_price;
        case "price_desc":
          return b.sale_price - a.sale_price;
        case "stock_asc":
          return getDisplayStock(a) - getDisplayStock(b);
        case "stock_desc":
          return getDisplayStock(b) - getDisplayStock(a);
        case "newest":
        default:
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
      }
    });

  return (
    <div className="space-y-5">
      <PageHeader
        title="الكتالوج والمخزون"
        description="إدارة الأصناف والأسعار والباركود والأطقم والربط الضريبي"
        actions={
          <>
            <ExcelImportButton
              templateFileName="نموذج_استيراد_الأصناف"
              templateHeaders={[
                "كود الصنف",
                "الباركود",
                "اسم الصنف",
                "سعر الشراء",
                "سعر البيع",
                "سعر الجملة",
                "حد الطلب",
              ]}
              sampleRow={{
                "كود الصنف": "ITM-0001",
                الباركود: "6221234567890",
                "اسم الصنف": "قميص قطن رجالي",
                "سعر الشراء": 250,
                "سعر البيع": 380,
                "سعر الجملة": 330,
                "حد الطلب": 5,
              }}
              onImportRows={handleExcelImport}
            />
            <Link href="/dashboard/catalog/items/new">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                إضافة صنف
              </Button>
            </Link>
          </>
        }
      />

      <TabStrip tabs={CATALOG_TABS} />

      {feedback && (
        <div
          role={feedbackError ? "alert" : "status"}
          className={
            feedbackError
              ? "rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive"
              : "rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground"
          }
        >
          <div className="flex items-center justify-between gap-3">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold hover:bg-black/5"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="بحث بالاسم أو الكود أو الباركود..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">كل التصنيفات</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_ar}
                </option>
              ))}
              <option value="__none__">بدون تصنيف</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as "" | "standard" | "bundle")
              }
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">كل الأنواع</option>
              <option value="standard">أصناف مفردة</option>
              <option value="bundle">أطقم / مجموعات</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="newest">الأحدث إضافة</option>
              <option value="name">الاسم (أ - ي)</option>
              <option value="code">الكود</option>
              <option value="price_asc">السعر: من الأقل</option>
              <option value="price_desc">السعر: من الأعلى</option>
              <option value="stock_asc">الرصيد: من الأقل</option>
              <option value="stock_desc">الرصيد: من الأعلى</option>
            </select>
            <label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-primary"
              />
              النواقص فقط
            </label>
            <select
              value={archiveFilter}
              onChange={(e) =>
                setArchiveFilter(e.target.value as "active" | "archived" | "all")
              }
              className="flex h-[var(--density-control-h)] w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="active">الأصناف النشطة</option>
              <option value="archived">المؤرشفة</option>
              <option value="all">الكل</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              مقارنة الرصيد:
            </span>
            <select
              value={stockOp}
              onChange={(e) => setStockOp(e.target.value as typeof stockOp)}
              className="flex h-9 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">اختر المقارنة...</option>
              <option value="gt">أكبر من</option>
              <option value="lt">أصغر من</option>
              <option value="eq">يساوي</option>
            </select>
            <Input
              type="number"
              inputMode="decimal"
              aria-label="قيمة مقارنة الرصيد"
              value={stockValue}
              onChange={(e) => setStockValue(e.target.value)}
              disabled={!stockOp}
              className="h-9 w-28"
              placeholder="0"
            />
            {(stockOp || stockValue) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStockOp("");
                  setStockValue("");
                }}
              >
                مسح المقارنة
              </Button>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-right text-sm">
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الكود</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الصنف</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">التصنيف</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الوحدة</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">سعر البيع</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الرصيد المتاح</th>
                  <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      جاري تحميل الأصناف...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      {archiveFilter === "archived"
                        ? "لا توجد أصناف مؤرشفة."
                        : "لا توجد أصناف مسجلة بعد. اضغط «إضافة صنف» أو استورد من Excel."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const displayStock = getDisplayStock(item);
                    return (
                      <tr key={item.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-mono text-xs tabular-nums">
                          {item.code}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <div className="flex items-center gap-2.5">
                            {item.image_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.image_url}
                                alt={item.name_ar}
                                className="h-8 w-8 rounded-md border border-border object-cover shrink-0"
                              />
                            ) : (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                {item.item_type === "bundle" ? (
                                  <Layers className="h-4 w-4 text-primary" />
                                ) : (
                                  <Package className="h-4 w-4" />
                                )}
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-1.5 font-semibold">
                                <span>{item.name_ar}</span>
                                {item.item_type === "bundle" && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    طقم
                                  </Badge>
                                )}
                                {!item.is_active && (
                                  <Badge variant="outline" className="text-[10px]">
                                    مؤرشف
                                  </Badge>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                                {item.bin_location && (
                                  <span>رف: {item.bin_location}</span>
                                )}
                                {item.is_tax_exempt && <span>• معفى ضريبياً</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                          {item.category_id ? catMap[item.category_id] ?? "—" : "—"}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                          {item.unit_id ? unitMap[item.unit_id] ?? "—" : "—"}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-bold tabular-nums">
                          {formatNumber(item.sale_price, 2)} ج.م
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] tabular-nums">
                          <Badge
                            variant={
                              displayStock <= item.min_stock
                                ? "outline"
                                : "secondary"
                            }
                          >
                            {formatNumber(displayStock, 2)}{" "}
                            {item.item_type === "bundle" ? "طقم" : ""}
                          </Badge>
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <div className="flex items-center gap-1">
                            <Link href={`/dashboard/catalog/items/${item.id}`}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`تعديل ${item.name_ar}`}
                                title="تعديل"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              aria-label={
                                item.is_active
                                  ? `أرشفة ${item.name_ar}`
                                  : `إلغاء أرشفة ${item.name_ar}`
                              }
                              title={item.is_active ? "أرشفة" : "إلغاء الأرشفة"}
                              onClick={() => toggleArchive(item)}
                            >
                              {item.is_active ? (
                                <Archive className="h-3.5 w-3.5" />
                              ) : (
                                <ArchiveRestore className="h-3.5 w-3.5 text-primary" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              aria-label={`حذف ${item.name_ar}`}
                              title="حذف"
                              onClick={() => setPendingDelete(item)}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <h2 id="confirm-delete-title" className="text-base font-extrabold">
              تأكيد حذف الصنف
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              هل تريد حذف «{pendingDelete.name_ar}» ({pendingDelete.code})؟ لا يمكن
              التراجع عن هذا الإجراء.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              إذا كان الصنف عليه فواتير أو حركات فسيتم رفض الحذف، وفي ذلك الحالة يمكنك
              أرشفته بدلاً من حذفه.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setPendingDelete(null)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={confirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {busy ? "جارٍ الحذف..." : "حذف نهائي"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
