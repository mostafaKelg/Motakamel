"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Layers, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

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

  async function handleDelete(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("items").delete().eq("id", id);
    if (error) {
      setFeedback(error.message);
      return;
    }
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

  const filtered = items.filter((it) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      it.name_ar.toLowerCase().includes(q) ||
      it.code.toLowerCase().includes(q) ||
      (it.barcode ?? "").toLowerCase().includes(q)
    );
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
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="بحث بالاسم أو الكود أو الباركود..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9"
            />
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
                      لا توجد أصناف مسجلة بعد. اضغط «إضافة صنف» أو استورد من Excel.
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
                              <Button type="button" variant="ghost" size="sm">
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(item.id)}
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
    </div>
  );
}
