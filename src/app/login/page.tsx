"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle2,
  Code2,
  Droplets,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageCircle,
  Refrigerator,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Sparkles,
  Store,
  User,
  Zap,
} from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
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
import { BUSINESS_TYPES } from "@/lib/constants/business-types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  formatEgyptianMobile,
  isValidEgyptianMobile,
  normalizeEgyptianMobile,
  translateAuthError,
} from "@/lib/validators/auth-helpers";

type AuthMode = "signin" | "signup";

const POPULAR_ACTIVITIES = [
  {
    label: "ملابس جاهزة",
    value: "ملابس جاهزة",
    icon: Shirt,
  },
  {
    label: "أدوات كهربائية",
    value: "أدوات كهربائية",
    icon: Zap,
  },
  {
    label: "أدوات صحية",
    value: "أدوات صحية",
    icon: Droplets,
  },
  {
    label: "أجهزة منزلية",
    value: "أجهزة منزلية",
    icon: Refrigerator,
  },
  {
    label: "سوبر ماركت",
    value: "سوبر ماركت وبقالة",
    icon: ShoppingCart,
  },
  {
    label: "تجارة جملة",
    value: "تجارة جملة وتوزيع",
    icon: Boxes,
  },
];

function AuthFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const configured = isSupabaseConfigured();

  const modeParam = searchParams.get("mode");
  const isLockedNotice = searchParams.get("locked") === "1";
  const authMode: AuthMode = modeParam === "signup" ? "signup" : "signin";

  function switchAuthMode(nextMode: AuthMode) {
    setError(null);
    setInfo(null);
    router.replace(`/login?mode=${nextMode}`, { scroll: false });
  }

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  // Auth fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0].value);
  const [customBusinessType, setCustomBusinessType] = useState("");

  const [loading, setLoading] = useState(false);
  const [devLoading, setDevLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  React.useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
        setError(null);
        setInfo("أدخل كلمة المرور الجديدة لحسابك.");
      }
    });
    return () => subscription.unsubscribe();
  }, [configured]);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (newPassword.length < 6) {
      setError("يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setLoading(false);
    if (updateError) {
      setError(translateAuthError(updateError.message));
      return;
    }
    setIsRecoveryMode(false);
    setInfo("تم تحديث كلمة المرور بنجاح! جاري تحويلك...");
    await redirectAfterLogin();
  }

  async function handleDevLogin() {
    setError(null);
    setInfo(null);
    setDevLoading(true);
    try {
      const res = await fetch("/api/dev-login", { method: "POST" });
      const data = (await res.json()) as { token_hash?: string; error?: string };
      if (!res.ok || !data.token_hash) {
        setError(data.error ?? "تعذّر تسجيل الدخول كمطور.");
        setDevLoading(false);
        return;
      }

      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: "magiclink",
      });
      setDevLoading(false);
      if (verifyError) {
        setError(translateAuthError(verifyError.message));
        return;
      }
      try {
        window.localStorage.removeItem("al_motkamel_ephemeral_flag");
      } catch {
        // Ignore
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setDevLoading(false);
      setError("تعذّر الاتصال بخدمة المطور.");
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError("يرجى إدخال بريدك الإلكتروني أولاً لإرسال رابط إعادة تعيين كلمة المرور.");
      return;
    }
    if (!configured) {
      setError("الخدمة غير متاحة حالياً. يرجى المحاولة لاحقاً.");
      return;
    }
    setResetLoading(true);
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/login` }
    );
    setResetLoading(false);
    if (resetError) {
      setError(translateAuthError(resetError.message));
      return;
    }
    setInfo("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.");
  }

  const resolvedBusinessType =
    businessType === "أخرى"
      ? customBusinessType.trim() || "نشاط تجاري"
      : businessType;

  async function redirectAfterLogin() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: memberships } = await supabase
      .from("company_users")
      .select("company_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1);

    if (memberships && memberships.length > 0) {
      router.push("/dashboard");
    } else {
      router.push("/onboarding");
    }
    router.refresh();
  }

  function handleWhatsappChange(value: string) {
    setWhatsappPhone(formatEgyptianMobile(value));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!configured) {
      setError("الخدمة غير متاحة حالياً. يرجى المحاولة لاحقاً.");
      return;
    }

    const supabase = createClient();

    if (authMode === "signin") {
      setLoading(true);
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setLoading(false);

      if (signInError) {
        setError(translateAuthError(signInError.message));
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.removeItem("al_motkamel_ephemeral_flag");
        } else {
          window.localStorage.setItem("al_motkamel_ephemeral_flag", "1");
          window.sessionStorage.setItem("al_motkamel_tab_alive", "1");
        }
      } catch {
        // Ignore storage restrictions
      }

      await redirectAfterLogin();
      return;
    }

    // Sign-up validation
    if (!fullName.trim()) {
      setError("يرجى إدخال الاسم الكامل.");
      return;
    }

    const normalizedPhone = normalizeEgyptianMobile(whatsappPhone);
    if (!isValidEgyptianMobile(normalizedPhone)) {
      setError(
        "يرجى إدخال رقم هاتف / واتساب مصري صحيح مكون من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015)."
      );
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          whatsapp_phone: normalizedPhone,
          business_type: resolvedBusinessType,
        },
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(translateAuthError(signUpError.message));
      return;
    }

    if (data.session) {
      await redirectAfterLogin();
    } else {
      setInfo(
        "تم إنشاء الحساب بنجاح! يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل إليك ثم تسجيل الدخول."
      );
      switchAuthMode("signin");
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
      <div className="mx-auto my-auto grid w-full max-w-5xl items-stretch gap-6 lg:grid-cols-12">
        {/* Right Column: Auth Form Card */}
        <div className="lg:col-span-6">
          <Card className="flex h-full flex-col justify-between border-border bg-card shadow-md">
            <div>
              <CardHeader className="space-y-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary">دخول آمن ومشفّر</Badge>
                </div>

                <div>
                  <CardTitle className="text-2xl">
                    {authMode === "signin"
                      ? "تسجيل الدخول إلى حسابك"
                      : "إنشاء حساب جديد لنشاطك"}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {authMode === "signin"
                      ? "أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى لوحة التحكم"
                      : "أنشئ حسابك وابدأ تجربة 15 يوماً مجاناً خلال دقيقة"}
                  </CardDescription>
                </div>

                {/* Single Clean Mode Switcher */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => switchAuthMode("signin")}
                    className={cn(
                      "rounded-lg py-2 text-sm font-bold transition-all cursor-pointer",
                      authMode === "signin"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAuthMode("signup")}
                    className={cn(
                      "rounded-lg py-2 text-sm font-bold transition-all cursor-pointer",
                      authMode === "signup"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    إنشاء حساب جديد
                  </button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {!configured && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-secondary p-3 text-xs text-foreground">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    <span>الخدمة غير متاحة حالياً. يرجى المحاولة لاحقاً.</span>
                  </div>
                )}

                {isLockedNotice && !error && !info && (
                  <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-secondary p-3 text-xs font-medium text-foreground">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    <span>
                      تم قفل الجلسة تلقائياً لعدم النشاط لحماية بياناتك. يرجى
                      تسجيل الدخول للمتابعة.
                    </span>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {info && (
                  <div className="flex items-start gap-2 rounded-xl border border-primary/30 bg-secondary p-3 text-xs font-medium text-secondary-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{info}</span>
                  </div>
                )}

                {isRecoveryMode ? (
                  <form onSubmit={handleUpdatePassword} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="newPassword">كلمة المرور الجديدة *</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="newPassword"
                          type={showPassword ? "text" : "password"}
                          dir="ltr"
                          placeholder="••••••••"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                          minLength={6}
                          className="border-border bg-background/60 pr-9 pl-10 text-foreground"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={
                            showPassword
                              ? "إخفاء كلمة المرور"
                              : "إظهار كلمة المرور"
                          }
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full rounded-xl shadow-xs"
                      size="lg"
                      disabled={loading}
                    >
                      {loading ? "جاري الحفظ..." : "حفظ كلمة المرور الجديدة"}
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                  </form>
                ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {/* Full Name (Signup only) */}
                  {authMode === "signup" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="fullName">الاسم الكامل *</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="fullName"
                          placeholder="مثال: أحمد محمد"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                          className="border-border bg-background/60 ps-9 text-foreground"
                        />
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label htmlFor="email">البريد الإلكتروني *</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        dir="ltr"
                        placeholder="name@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="border-border bg-background/60 pr-9 pl-3 text-foreground"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">كلمة المرور *</Label>
                      {authMode === "signin" && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={resetLoading}
                          className="text-xs font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {resetLoading ? "جاري الإرسال..." : "نسيت كلمة المرور؟"}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        dir="ltr"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={6}
                        className="border-border bg-background/60 pr-9 pl-10 text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword
                            ? "إخفاء كلمة المرور"
                            : "إظهار كلمة المرور"
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me (Sign-In only) */}
                  {authMode === "signin" && (
                    <label className="flex items-center justify-between rounded-xl border border-border bg-background/40 px-3 py-2 text-xs cursor-pointer">
                      <span className="font-medium text-foreground">
                        تذكرني على هذا الجهاز
                      </span>
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                    </label>
                  )}

                  {/* WhatsApp / Mobile (Signup only - Highlighted Mandatory Field) */}
                  {authMode === "signup" && (
                    <>
                      <div className="rounded-xl border border-primary/35 bg-primary/5 p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="whatsappPhone"
                            className="flex items-center gap-1.5 font-bold text-foreground"
                          >
                            <MessageCircle className="h-4 w-4 text-primary" />
                            رقم الهاتف / الواتساب *
                          </Label>
                          <Badge variant="secondary" className="text-[10px]">
                            تواصل ودعم سريع
                          </Badge>
                        </div>
                        <div className="relative">
                          <MessageCircle className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
                          <Input
                            id="whatsappPhone"
                            type="tel"
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="010 1234 5678"
                            value={whatsappPhone}
                            onChange={(e) => handleWhatsappChange(e.target.value)}
                            required
                            className="border-border bg-background/60 pr-9 pl-3 text-foreground tabular-nums"
                          />
                        </div>
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          نستخدم رقم الواتساب للتواصل السريع، الدعم الفني، وتأكيد
                          تفعيل الباقات.
                        </p>
                      </div>

                      {/* Business Type */}
                      <div className="space-y-1.5">
                        <Label htmlFor="businessType">نوع النشاط التجاري *</Label>
                        <div className="relative">
                          <Store className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <select
                            id="businessType"
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            className="flex h-[var(--density-control-h)] w-full rounded-lg border border-border bg-background/60 ps-9 pe-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {BUSINESS_TYPES.map((bt) => (
                              <option
                                key={bt.value}
                                value={bt.value}
                                className="bg-card text-foreground"
                              >
                                {bt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {businessType === "أخرى" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="customBusinessType">
                            اذكر نوع النشاط *
                          </Label>
                          <Input
                            id="customBusinessType"
                            placeholder="مثال: مفروشات وستائر، مستلزمات طبية..."
                            value={customBusinessType}
                            onChange={(e) =>
                              setCustomBusinessType(e.target.value)
                            }
                            required
                            className="border-border bg-background/60 text-foreground"
                          />
                        </div>
                      )}
                    </>
                  )}

                  <Button
                    type="submit"
                    className="mt-1 w-full rounded-xl shadow-xs"
                    size="lg"
                    disabled={loading}
                  >
                    {loading
                      ? "جاري التنفيذ..."
                      : authMode === "signin"
                      ? "تسجيل الدخول"
                      : "إنشاء الحساب والمتابعة"}
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </form>
                )}

                {process.env.NODE_ENV === "development" && (
                  <div className="pt-2 border-t border-border">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={devLoading}
                      onClick={handleDevLogin}
                      className="w-full rounded-xl gap-2"
                    >
                      <Code2 className="h-4 w-4 text-primary" />
                      {devLoading
                        ? "جاري الدخول بوضع المطور..."
                        : "الدخول السريع كمطور (معاينة كافة المميزات)"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </div>

            <div className="border-t border-border px-6 py-3.5 text-center text-xs text-muted-foreground">
              {authMode === "signin" ? (
                <span>
                  جديد في المتكامل؟{" "}
                  <button
                    type="button"
                    onClick={() => switchAuthMode("signup")}
                    className="font-bold text-primary hover:underline cursor-pointer"
                  >
                    جرّب 15 يوماً مجاناً
                  </button>
                </span>
              ) : (
                <span>
                  لديك حساب بالفعل؟{" "}
                  <button
                    type="button"
                    onClick={() => switchAuthMode("signin")}
                    className="font-bold text-primary hover:underline cursor-pointer"
                  >
                    سجّل الدخول الآن
                  </button>
                </span>
              )}
            </div>
          </Card>
        </div>

        {/* Left Column: Enriched Branded Info Card (Equal Height) */}
        <div className="hidden lg:col-span-6 lg:block">
          <Card className="flex h-full flex-col justify-between border-border bg-card p-7 shadow-xs">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                <Building2 className="h-4 w-4 text-primary" />
                <span>منصة واحدة لكل الأنشطة التجارية</span>
              </div>

              <h2 className="text-2xl font-extrabold leading-snug text-foreground">
                ابدأ إدارة مبيعاتك ومخزونك وضرائبك باحترافية من اليوم الأول
              </h2>

              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span>
                    شجرة حسابات قياسية وبنود ضرائب جاهزة تلقائياً فور إنشاء شركتك.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span>
                    حساب مرن لتكلفة المخزون (المتوسط المرجح، أو التبديل لآخر شراء
                    و FIFO في الباقات المدفوعة) وحفظ هامش الربح في كل فاتورة.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span>
                    دعم كامل للطباعة الحرارية 80mm وفواتير A5 و A4 وتصدير Excel
                    و PDF.
                  </span>
                </li>
              </ul>

              <div className="rounded-xl border border-border bg-background/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-bold text-foreground">
                    أنشطة شائعة تستخدم المتكامل:
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    اختر نشاطك للبدء
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {POPULAR_ACTIVITIES.map((item, idx) => {
                    const Icon = item.icon;
                    const isSelected =
                      authMode === "signup" && businessType === item.value;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setBusinessType(item.value);
                          switchAuthMode("signup");
                        }}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-xl border p-2.5 text-start transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-xs",
                          isSelected
                            ? "border-primary bg-secondary/70 shadow-xs"
                            : "border-border bg-card/80 hover:bg-card"
                        )}
                      >
                        <div
                          className={cn(
                            "animate-icon-float flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-primary"
                          )}
                          style={{ animationDelay: `${idx * 0.35}s` }}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-semibold leading-tight text-foreground">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Enrichment: Mini Ready Preview + Security Badge */}
            <div className="mt-6 space-y-3">
              <div className="rounded-xl border border-primary/25 bg-secondary/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-primary">
                    <Sparkles className="h-4 w-4" />
                    جاهز للعمل في أقل من دقيقتين
                  </span>
                  <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                    EGP • RTL
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-foreground">
                  شجرة حسابات + ضرائب القيمة المضافة والخصم + كاشير وفواتير — كل
                  شيء يُهيّأ تلقائياً فور إتمام التسجيل.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-4 py-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-2 font-semibold text-foreground">
                  <Lock className="h-4 w-4 text-primary" />
                  تشفير كامل وعزل بيانات لكل شركة
                </span>
                <span className="text-[11px]">حماية 24/7</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader />
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            جاري التحميل...
          </div>
        }
      >
        <AuthFormContent />
      </Suspense>
    </div>
  );
}
