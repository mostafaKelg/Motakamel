import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Intl يدرج علامة الاتجاه العربية U+061C قبل الإشارة السالبة، فنحذفها لتظهر "-300" نظيفة.
function stripDirectionalMark(text: string): string {
  return text.replace(/\u061C/g, "");
}

export function formatEGP(amount: number): string {
  return stripDirectionalMark(
    new Intl.NumberFormat("ar-EG", {
      style: "currency",
      currency: "EGP",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  );
}

export function formatNumber(value: number, decimals = 2): string {
  return stripDirectionalMark(
    new Intl.NumberFormat("ar-EG", {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    }).format(value)
  );
}
