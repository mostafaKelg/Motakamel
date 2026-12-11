"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { ExcelImportButton } from "@/components/dashboard/excel-import-button";
import { PageHeader } from "@/components/dashboard/page-header";
import { CATALOG_TABS } from "@/components/dashboard/section-tabs";
import { TabStrip } from "@/components/dashboard/tab-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/types/database";

export default function CategoriesPage() {
  const { company } = useCompany();
  const [rows, setRows] = useState<Category[]>([]);
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    if (!company) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar");
    if (data) setRows(data as Category[]);
  }, [company]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("categories")
      .select("*")
      .eq("company_id", company.id)
      .order("name_ar")
      .then(({ data }) => {
        if (active && data) setRows(data as Category[]);
      });
    return () => {
      active = false;
    };
  }, [company]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!company || !nameAr.trim()) return;
    setSaving(true);
    setFeedback(null);

    const supabase = createClient();
    const payload = {
      company_id: company.id,
      name_ar: nameAr.trim(),
      description: description.trim() || null,
    };

    const { error } = editingId
      ? await supabase.from("categories").update(payload).eq("id", editingId)
      : await supabase.from("categories").insert(payload);

    setSaving(false);
    if (error) {
      setFeedback(error.message);
      return;
    }
    setNameAr("");
    setDescription("");
    setEditingId(null);
    await loadRows();
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from("categories").delete().eq("id", id);
    await loadRows();
  }

  async function handleExcelImport(excelRows: Record<string, unknown>[]) {
    if (!company) return;
    const payload = excelRows
      .map((r) => ({
        company_id: company.id,
        name_ar: String(r["اسم التصنيف"] || r["name_ar"] || "").trim(),
        description: String(r["الوصف"] || r["description"] || "").trim() || null,
      }))
      .filter((r) => r.name_ar.length > 0);
    if (payload.length === 0) return;

    const supabase = createClient();
    const { error } = await supabase.from("categories").insert(payload);
    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback(`تم استيراد ${payload.length} تصنيف بنجاح.`);
    await loadRows();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="تصنيفات الأصناف"
        description="تنظيم المنتجات في مجموعات وتصنيفات واضحة"
        actions={
          <ExcelImportButton
            templateFileName="نموذج_التصنيفات"
            templateHeaders={["اسم التصنيف", "الوصف"]}
            sampleRow={{ "اسم التصنيف": "ملابس رجالي", الوصف: "قمصان وبنطلونات" }}
            onImportRows={handleExcelImport}
          />
        }
      />

      <TabStrip tabs={CATALOG_TABS} />

      {feedback && (
        <div className="rounded-xl border border-primary/30 bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground">
          {feedback}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-3 text-base font-bold">
              {editingId ? "تعديل التصنيف" : "إضافة تصنيف جديد"}
            </h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="catName">اسم التصنيف *</Label>
                <Input
                  id="catName"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="catDesc">وصف مختصر</Label>
                <Input
                  id="catDesc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving} className="flex-1">
                  <Plus className="h-4 w-4" />
                  {editingId ? "حفظ التعديل" : "إضافة"}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      setNameAr("");
                      setDescription("");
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
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">التصنيف</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">الوصف</th>
                    <th className="px-[var(--density-cell-px)] py-[var(--density-cell-py)]">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-muted-foreground">
                        لا توجد تصنيفات بعد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/20">
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] font-semibold">
                          {row.name_ar}
                        </td>
                        <td className="px-[var(--density-cell-px)] py-[var(--density-cell-py)] text-xs text-muted-foreground">
                          {row.description ?? "—"}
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
                                setDescription(row.description ?? "");
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(row.id)}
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
    </div>
  );
}
