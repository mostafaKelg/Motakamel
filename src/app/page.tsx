import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  CloudCog,
  FileCheck2,
  History,
  Lock,
  Package,
  Percent,
  Printer,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { HeroLivePreview } from "@/components/landing/hero-live-preview";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { PricingSection } from "@/components/landing/pricing-section";
import { RoiCalculator } from "@/components/landing/roi-calculator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const SECURITY_CARDS = [
  {
    icon: Lock,
    title: "عزل كامل لبيانات كل شركة",
    description:
      "تُعزل بيانات كل نشاط تجاري بصلاحيات صارمة على مستوى قاعدة البيانات لمنع أي تداخل بين الشركات.",
  },
  {
    icon: ShieldCheck,
    title: "عمليات مالية ذرية محمية",
    description:
      "كل فاتورة أو سند يُحفظ في معاملة واحدة متكاملة؛ إما أن تكتمل كل القيود والمخزون معاً أو تتراجع بأمان.",
  },
  {
    icon: History,
    title: "سجل مراقبة للتعديلات (Audit Log)",
    description:
      "توثيق تلقائي لكل تعديل على الفواتير المرحّلة بالوقت والمستخدم والقيم قبل وبعد التعديل.",
  },
  {
    icon: CloudCog,
    title: "نسخ احتياطي سحابي مستمر",
    description:
      "بياناتك محفوظة سحابياً على مدار الساعة مع إمكانية العمل من أي متصفح أو جهاز دون تثبيت.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* 1. Navbar */}
      <LandingNavbar />

      <main className="flex-1">
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-secondary/45 via-background to-background">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-16">
            <div className="space-y-5 lg:col-span-6">
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-secondary px-3.5 py-1.5 text-xs font-bold text-secondary-foreground transition-colors hover:bg-accent"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>
                  جديد: نظام ضرائب القيمة المضافة والخصم + تعديل الفواتير بصلاحيات
                  رقابية ←
                </span>
              </a>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                حوّل حركة محلك اليومية إلى{" "}
                <span className="text-primary">أرباح واضحة</span> وقرارات دقيقة.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                يجمع «المتكامل» بين سرعة الكاشير والمبيعات، والمحاسبة الخلفية
                التلقائية، وإدارة المخزون والضرائب في منصة واحدة صُممت خصيصاً
                للمحلات وشركات الجملة والتجزئة في مصر.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/login?mode=signup">
                  <Button size="lg" className="h-12 rounded-xl px-7 text-base shadow-sm">
                    ابدأ مجاناً في دقيقة
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#pricing">
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-12 rounded-xl border-border bg-card/60 px-6 text-base hover:bg-muted"
                  >
                    استكشف الباقات والأسعار
                  </Button>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-border pt-5 sm:max-w-md">
                <div>
                  <p className="text-lg font-extrabold text-foreground tabular-nums">
                    100%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    دعم عربي RTL كامل
                  </p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-foreground tabular-nums">
                    80mm / A5 / A4
                  </p>
                  <p className="text-xs text-muted-foreground">
                    طباعة كاشير وفواتير
                  </p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-foreground tabular-nums">
                    EGP
                  </p>
                  <p className="text-xs text-muted-foreground">
                    متوافق ضريبياً بمصر
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroLivePreview />
            </div>
          </div>
        </section>

        {/* 3. Interactive ROI & Time-Savings Calculator */}
        <RoiCalculator />

        {/* 4. Platform Core Pillars (01 to 04) */}
        <section
          id="features"
          className="scroll-mt-24 md:scroll-mt-28 border-y border-border bg-muted/25 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <Badge variant="secondary">المحاور الأربعة للنظام</Badge>
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                منظومة متكاملة تعمل بتناغم من أول فاتورة
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                كل قسم في «المتكامل» مبني ليخدم سرعة التشغيل اليومي دون التضحية
                بالدقة المحاسبية.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Pillar 01 */}
              <Card className="flex flex-col justify-between overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-primary tabular-nums">
                      01
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Zap className="h-4 w-4" />
                    </div>
                  </div>
                  <CardTitle className="pt-2 text-lg">
                    مبيعات ونقطة بيع فائقة السرعة
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    دعم الباركود والاختصارات السريعة، طباعة كاشير 80mm وفواتير A5 و
                    A4، وتعديل الفواتير المرحّلة بصلاحية مع سجل تدقيق (Audit Log).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Printer className="h-3.5 w-3.5 text-primary" />
                        قوالب ومقاسات الطباعة الجاهزة
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        F9 طباعة فورية
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-center sm:grid-cols-4">
                      <div className="rounded-lg bg-muted/60 py-2 font-semibold">
                        كاشير 80mm
                      </div>
                      <div className="rounded-lg bg-muted/60 py-2 font-semibold">
                        مقاس A5
                      </div>
                      <div className="rounded-lg bg-secondary py-2 font-bold text-secondary-foreground">
                        احترافي A4
                      </div>
                      <div className="rounded-lg bg-muted/60 py-2 font-semibold">
                        تصدير PDF
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Pillar 02 */}
              <Card className="flex flex-col justify-between overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-primary tabular-nums">
                      02
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Package className="h-4 w-4" />
                    </div>
                  </div>
                  <CardTitle className="pt-2 text-lg">
                    مخزون ذكي بطرق تقييم مرنة
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    حساب تلقائي بالمتوسط المرجح مع إتاحة التبديل في الباقات المدفوعة
                    إلى آخر سعر شراء أو FIFO، وحفظ تكلفة الصنف لحظة البيع بدقة.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-2 tabular-nums">
                    <div className="flex items-center justify-between font-bold">
                      <span>مراقبة الرصيد والتكلفة</span>
                      <span className="text-success">محدّث لحظياً</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                      <span>المتوسط المرجح للصنف</span>
                      <span className="font-extrabold text-primary">245.50 ج.م</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                      <span>تنبيه حد الطلب</span>
                      <span className="font-bold text-warning">3 أصناف قاربت النفاد</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Pillar 03 */}
              <Card className="flex flex-col justify-between overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-primary tabular-nums">
                      03
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">
                      <BookOpen className="h-4 w-4" />
                    </div>
                  </div>
                  <CardTitle className="pt-2 text-lg">
                    محاسبة تلقائية بدون تعقيد
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    قيود يومية تُنشأ في الخلفية مع كل فاتورة أو سند قبض وصرف،
                    وشجرة حسابات قياسية جاهزة لمحلات الجملة والتجزئة.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between font-bold pb-1">
                      <span>شجرة الحسابات القياسية</span>
                      <Badge variant="secondary" className="text-[10px]">
                        متوازنة آلياً
                      </Badge>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>1101 • النقدية بالخزينة الرئيسية</span>
                      <span className="font-semibold text-foreground">أصول</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>2102 • ض.ق.م مخرجات مستحقة</span>
                      <span className="font-semibold text-foreground">التزامات</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>4101 • إيرادات المبيعات</span>
                      <span className="font-semibold text-foreground">إيرادات</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Pillar 04 */}
              <Card className="flex flex-col justify-between overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-primary tabular-nums">
                      04
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Percent className="h-4 w-4" />
                    </div>
                  </div>
                  <CardTitle className="pt-2 text-lg">
                    منظومة ضرائب متكاملة
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    دعم ضريبة القيمة المضافة (14% شامل أو غير شامل) وضريبة الخصم
                    والتحصيل (1% / 3%) وتقارير الإقرار الضريبي الجاهزة.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-2 tabular-nums">
                    <div className="flex items-center justify-between font-bold">
                      <span>ملخص الإقرار الضريبي</span>
                      <FileCheck2 className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>ضريبة المخرجات (المبيعات)</span>
                      <span className="font-semibold text-foreground">18,400 ج.م</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>ضريبة المدخلات (المشتريات)</span>
                      <span className="font-semibold text-foreground">11,200 ج.م</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-1.5 font-extrabold text-primary">
                      <span>صافي الضريبة المستحقة</span>
                      <span>7,200 ج.م</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* 5. Current Process vs. Al Motkamel */}
        <section
          id="how-it-works"
          className="scroll-mt-24 md:scroll-mt-28 mx-auto max-w-7xl px-4 py-14 sm:px-6"
        >
          <div className="mb-10 max-w-2xl space-y-2">
            <Badge variant="secondary">الفرق في سير العمل اليومي</Badge>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              وداعاً للتسجيل اليدوي المكرر وأخطاء الحسابات
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Traditional */}
            <Card className="border-border bg-muted/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-muted-foreground">
                  <XCircle className="h-5 w-5 text-destructive" />
                  الطريقة التقليدية (دفاتر أو برامج معقدة)
                </CardTitle>
                <CardDescription>
                  تشتت بين الفواتير الورقية، ملفات الإكسيل، ومراجعة آخر الشهر
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-start gap-2.5">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <span>تسجيل يدوي متكرر للفاتورة ثم للمخزون ثم لدفتر الخزينة.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <span>أخطاء متكررة في حساب متوسط التكلفة عند تغير أسعار الشراء.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <span>صعوبة معرفة صافي الربح الحقيقي والضرائب المستحقة لحظياً.</span>
                </div>
              </CardContent>
            </Card>

            {/* Al Motkamel */}
            <Card className="border-primary/40 bg-card shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-foreground">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  مع برنامج المتكامل
                </CardTitle>
                <CardDescription>
                  إدخال واحد من شاشة الفاتورة يحدّث كل المنظومة في نفس اللحظة
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span>
                    فاتورة واحدة تُحدّث المخزون، الخزينة، حساب العميل، والضرائب في
                    عملية ذرية واحدة خلال ثوانٍ.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span>
                    احتساب تلقائي للمتوسط المرجح وحفظ تكلفة الصنف لحظة البيع بدقة.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span>
                    تقارير أرباح وكشوف حسابات وإقرار ضريبي جاهز بضغطة زر واحدة.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 6. Pricing Section */}
        <div className="border-t border-border bg-muted/20">
          <PricingSection />
        </div>

        {/* 7. Security & Reliability */}
        <section
          id="security"
          className="scroll-mt-24 md:scroll-mt-28 border-y border-border bg-card py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl space-y-2">
              <Badge variant="secondary">الأمان والموثوقية</Badge>
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                بياناتك المالية محمية بأعلى معايير الأمان
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                بنية تقنية مصممة لحماية أرقام شركتك ومنع أي أخطاء أو تداخل في
                البيانات.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {SECURITY_CARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="bg-background">
                    <CardHeader>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription className="leading-relaxed">
                        {item.description}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. Final CTA */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <Card className="overflow-hidden border-primary/30 bg-gradient-to-l from-secondary/80 via-card to-card shadow-md">
            <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:p-10 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-2">
                <h2 className="text-2xl font-extrabold sm:text-3xl">
                  جاهز لتنظيم حسابات ومخزون محلك باحترافية؟
                </h2>
                <p className="text-sm text-muted-foreground sm:text-base">
                  ابدأ تجربتك المجانية الآن في دقيقة واحدة — بدون بطاقة بنكية، ومع
                  شجرة حسابات وضرائب جاهزة للتشغيل الفوري.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link href="/login?mode=signup">
                  <Button size="lg" className="h-12 rounded-xl px-7 text-base shadow-sm">
                    ابدأ مجاناً الآن
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="lg"
                    className="h-12 rounded-xl border-border bg-card/60 px-6 hover:bg-muted"
                  >
                    تسجيل الدخول
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <Calculator className="h-4 w-4 text-primary" />
            <span>المتكامل — برنامج المحاسبة المتكامل للأعمال</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a href="#features" className="hover:text-foreground">
              المميزات
            </a>
            <a href="#calculator" className="hover:text-foreground">
              احسب توفيرك
            </a>
            <a href="#pricing" className="hover:text-foreground">
              الباقات
            </a>
            <Link href="/login" className="hover:text-foreground">
              تسجيل الدخول
            </Link>
            <Link href="/login?mode=signup" className="hover:text-foreground">
              إنشاء حساب
            </Link>
          </div>

          <p className="tabular-nums">
            © 2026 المتكامل. جميع الحقوق محفوظة.
          </p>
        </div>
      </footer>
    </div>
  );
}
