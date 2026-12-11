const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toWesternDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizeEgyptianMobile(raw: string): string {
  let digits = toWesternDigits(raw).replace(/\D/g, "");
  if (digits.startsWith("0020")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("201") && digits.length >= 12) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 11);
}

export function formatEgyptianMobile(raw: string): string {
  const digits = normalizeEgyptianMobile(raw);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7, 11)}`;
}

export function isValidEgyptianMobile(raw: string): boolean {
  const digits = normalizeEgyptianMobile(raw);
  return /^01[0125]\d{8}$/.test(digits);
}

export function translateAuthError(message: string): string {
  const msg = message.toLowerCase();

  if (msg.includes("invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }
  if (msg.includes("email not confirmed")) {
    return "يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك.";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.";
  }
  if (msg.includes("password should be at least")) {
    return "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.";
  }
  if (msg.includes("unable to validate email") || msg.includes("invalid email")) {
    return "صيغة البريد الإلكتروني غير صحيحة.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests") || msg.includes("email rate limit exceeded")) {
    return "تم إرسال عدة طلبات في وقت قصير. يرجى الانتظار قليلاً ثم المحاولة.";
  }
  if (msg.includes("failed to fetch") || msg.includes("network")) {
    return "تعذّر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.";
  }
  return "حدث خطأ غير متوقع أثناء المصادقة. يرجى المحاولة مرة أخرى.";
}
