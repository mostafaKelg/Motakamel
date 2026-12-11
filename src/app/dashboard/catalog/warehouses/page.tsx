"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, Pencil, Plus, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { CATALOG_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { Warehouse } from "@/types/database";

export default function WarehousesPage() {
  const { company, plan } = useCompany();
  const [rows, setRows] = useState<Warehouse[]>([]);
  const [nameAr, setNameAr] = useState("");
  const [address, setAddress] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isPro = plan?.code === "pro";

  const loadRows = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("warehouses")
      .select("*")
      .eq("company_id", company.id)
      .order("is_default", { ascending: false })
      .order("name_ar");
    if (data) setRows(data as Warehouse[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("warehouses")
      .select("*")
      .eq("company_id", company.id)
      .order("is_default", { ascending: false })
      .order("name_ar")
      .then(({ data }) => {
        if (active && data) setRows(data as Warehouse[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !nameAr.trim()) return;

    if (!editingId && !isPro && rows.length >= 1) {
      setFeedback("إضافة أكثر من مخزن متاحة في الباقة الاحترافية فقط.");
      return;
    }

    setSaving(true);
    setFeedback(null);
    const supabase = createClient();
    const payload = {
      company_id: company.id,
      name_ar: nameAr.trim(),
      address: address.trim() || null,
    };

    const { error } = editingId
      ? await supabase.from("warehouses").update(payload).eq("id", editingId)
      : await supabase.from("warehouses").insert(payload);

    setSaving(false);
    if (error) {
      setFeedback(error.message);
      return;
    }
    setNameAr("");
    setAddress("");
    setEditingId(null);
    await loadRows();
  }

  async function handleDelete(row: Warehouse) {
    if (row.is_default) {
      setFeedback("لا يمكن حذف المخزن الرئيسي الافتراضي.");
      return;
    }
    const supabase = createClient();
    await supabase.from("warehouses").delete().eq("id", row.id);
    await loadRows();
  }

  const canAddMore = isPro || rows.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="المخازن ومواقع التخزين"
        description="إدارة المخزن الرئيسي ومخازن الفروع وتتبع أماكن تخزين الأصناف"
      />

      <TabStrip tabs={CATALOG_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {editingId ? "تعديل المخزن" : "إضافة مخزن جديد"}
              </h2>
              {!isPro && (
                <Badge variant="outline" className="gap-1 text-[10px]">
                  <Lock className="h-3 w-3" />
                  تعدد المخازن: احترافية
                </Badge>
              )}
            </div>

            {!isPro && !editingId && rows.length >= 1 && (
              <div className="rounded-xl border border-border bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                باقتك الحالية تشمل <strong>المخزن الرئيسي</strong> فقط. الترقية
                إلى <strong>الباقة الاحترافية</strong> تفتح لك إضافة عدد غير
                محدود من المخازن والفروع.
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="whName">اسم المخزن *</Label>
                <Input
                  id="whName"
                  placeholder="مثال: مخزن الجملة - العبور"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  disabled={!editingId && !canAddMore}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="whAddr">العنوان / الوصف</Label>
                <Input
                  id="whAddr"
                  placeholder="المنطقة الصناعية..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={!editingId && !canAddMore}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={saving || (!editingId && !canAddMore)}
                  className="flex-1"
                >
                  <Plus className="h-4 w-4" />
                  {editingId ? "حفظ التعديل" : "إضافة المخزن"}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setNameAr("");
                      setAddress("");
                    }}
                  >
                    إلغاء
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">المخزن</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">العنوان</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الحالة</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        جاري تجهيز المخزن الرئيسي...
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          <div className="flex items-center gap-2">
                            <WarehouseIcon className="h-4 w-4 text-primary" />
                            <span>{row.name_ar}</span>
                          </div>
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                          {row.address ?? "—"}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          {row.is_default ? (
                            <Badge variant="secondary">افتراضي</Badge>
                          ) : (
                            <Badge variant="outline">فرعي</Badge>
                          )}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingId(row.id);
                                setNameAr(row.name_ar);
                                setAddress(row.address ?? "");
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {!row.is_default && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDelete(row)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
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
    </div>
  );
}
