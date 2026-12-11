"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Printer } from "lucide-react";
import { useCompany } from "@/components/dashboard/company-context";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn, formatNumber } from "@/lib/utils";
import type {
  Contact,
  Invoice,
  InvoiceItem,
  InvoiceTemplate,
  Item,
} from "@/types/database";

const TEMPLATE_OPTIONS: Array<{ value: InvoiceTemplate; label: string }> = [
  { value: "pos-80mm", label: "كاشير حراري 80mm" },
  { value: "a5-pro", label: "نصف صفحة A5" },
  { value: "a4-pro", label: "احترافي A4" },
  { value: "simple", label: "نموذج بسيط" },
];

export default function InvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const { company } = useCompany();
  const [template, setTemplate] = useState<InvoiceTemplate>("a4-pro");
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [lines, setLines] = useState<InvoiceItem[]>([]);
  const [itemMap, setItemMap] = useState<Record<string, Item>>({});
  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!company || !params.id) return;
    let active = true;
    const supabase = createClient();

    async function loadPrintData() {
      const [invRes, linesRes, itemsRes] = await Promise.all([
        supabase.from("invoices").select("*").eq("id", params.id).single(),
        supabase
          .from("invoice_items")
          .select("*")
          .eq("invoice_id", params.id)
          .order("sort_order"),
        supabase
          .from("items")
          .select("*")
          .eq("company_id", company!.id),
      ]);

      if (!active) return;

      if (invRes.data) {
        const inv = invRes.data as Invoice;
        setInvoice(inv);
        if (inv.contact_id) {
          const { data: cData } = await supabase
            .from("contacts")
            .select("*")
            .eq("id", inv.contact_id)
            .single();
          if (active && cData) setContact(cData as Contact);
        }
      }
      if (linesRes.data) setLines(linesRes.data as InvoiceItem[]);
      if (itemsRes.data) {
        setItemMap(
          Object.fromEntries((itemsRes.data as Item[]).map((i) => [i.id, i]))
        );
      }
      setLoading(false);
    }

    void loadPrintData();
    return () => {
      active = false;
    };
  }, [company, params.id]);

  if (loading || !invoice || !company) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        جاري تجهيز معاينة الطباعة...
      </div>
    );
  }

  const isThermal = template === "pos-80mm";
  const isA5 = template === "a5-pro";

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          aside, header, .print-hidden { display: none !important; }
          main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; }
          @page {
            size: ${isThermal ? "80mm auto" : isA5 ? "A5" : "A4"};
            margin: ${isThermal ? "4mm" : "10mm"};
          }
        }
      `}</style>

      {/* Print Controls */}
      <div className="print-hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TEMPLATE_OPTIONS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTemplate(t.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                template === t.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/dashboard/invoices/${invoice.id}`}>
            <Button variant="outline" size="sm">
              <ArrowRight className="h-4 w-4" />
              العودة للفاتورة
            </Button>
          </Link>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            طباعة الآن
          </Button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div
        className={cn(
          "mx-auto rounded-xl border border-border bg-white text-slate-900 shadow-sm",
          isThermal
            ? "max-w-[80mm] p-3 text-xs"
            : isA5
            ? "max-w-[148mm] p-5 text-xs"
            : "max-w-[210mm] p-8 text-sm"
        )}
      >
        <div className="border-b border-slate-300 pb-3 text-center space-y-1">
          <h1 className={cn("font-extrabold", isThermal ? "text-base" : "text-xl")}>
            {company.name}
          </h1>
          {company.address && (
            <p className="text-xs text-slate-600">{company.address}</p>
          )}
          <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-600">
            {company.phone && <span>هاتف: {company.phone}</span>}
            {company.tax_number && <span>ر.ض: {company.tax_number}</span>}
          </div>
        </div>

        <div className="my-3 grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-slate-500">رقم المستند: </span>
            <strong className="tabular-nums">{invoice.invoice_no}</strong>
          </div>
          <div className="text-left">
            <span className="text-slate-500">التاريخ: </span>
            <strong className="tabular-nums">{invoice.invoice_date}</strong>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">العميل / المورد: </span>
            <strong>{contact?.name ?? "نقدي مباشر"}</strong>
          </div>
        </div>

        <table className="w-full border-collapse text-right text-xs">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100">
              <th className="py-1.5 px-1">الصنف</th>
              <th className="py-1.5 px-1">الكمية</th>
              <th className="py-1.5 px-1">السعر</th>
              <th className="py-1.5 px-1">الإجمالي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="py-1.5 px-1 font-medium">
                  {itemMap[l.item_id]?.name_ar ?? "صنف"}
                </td>
                <td className="py-1.5 px-1 tabular-nums">
                  {formatNumber(l.qty, 2)}
                </td>
                <td className="py-1.5 px-1 tabular-nums">
                  {formatNumber(l.unit_price, 2)}
                </td>
                <td className="py-1.5 px-1 font-bold tabular-nums">
                  {formatNumber(l.line_total, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 space-y-1 border-t border-slate-300 pt-2 text-xs tabular-nums">
          <div className="flex justify-between">
            <span>الصافي:</span>
            <span>{formatNumber(invoice.subtotal, 2)} ج.م</span>
          </div>
          {invoice.discount_amount > 0 && (
            <div className="flex justify-between">
              <span>الخصم:</span>
              <span>-{formatNumber(invoice.discount_amount, 2)} ج.م</span>
            </div>
          )}
          {invoice.tax_amount > 0 && (
            <div className="flex justify-between">
              <span>الضريبة:</span>
              <span>{formatNumber(invoice.tax_amount, 2)} ج.م</span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-300 pt-1 text-sm font-extrabold">
            <span>الإجمالي:</span>
            <span>{formatNumber(invoice.total_amount, 2)} ج.م</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>المدفوع:</span>
            <span>{formatNumber(invoice.paid_amount, 2)} ج.م</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>المتبقي:</span>
            <span>{formatNumber(invoice.remaining_amount, 2)} ج.م</span>
          </div>
        </div>
      </div>
    </div>
  );
}
