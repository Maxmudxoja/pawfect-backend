// ADMIN TOAST: redirect'dan keyin sahifada ko'rsatiladigan qisqa xabar (alert() o'rniga).
// Server URL'ga faqat KALIT qo'yadi (?toast=PRODUCT_CREATED yoki ?toast=NOT_AUTHENTICATED), matnni emas.
// Kalit shu fayldagi oq ro'yxatdan (muvaffaqiyat kalitlari + Message enum kalitlari) olinadi; noma'lum kalit e'tiborsiz qoladi,
// shuning uchun URL orqali ixtiyoriy matn yoki HTML ko'rsatib bo'lmaydi. Matn EJS'da <%= %> bilan (escape) chiqadi.
import { NextFunction, Request, Response } from "express";
import { Message } from "../Errors";

export type AdminToastType = "success" | "error" | "info";

export interface AdminToast {
  type: AdminToastType;
  message: string;
}

// Muvaffaqiyat xabarlari (server redirect qiladigan joylar uchun).
const SUCCESS_TOASTS: Record<string, string> = {
  PRODUCT_CREATED: "Product created",
  SIGNED_OUT: "Signed out",
};

// Kalit -> toast. Muvaffaqiyat kaliti bo'lsa success, Message enum kaliti bo'lsa error, boshqa holatda null.
export function resolveAdminToast(key: unknown): AdminToast | null {
  if (typeof key !== "string") return null;
  if (Object.prototype.hasOwnProperty.call(SUCCESS_TOASTS, key))
    return { type: "success", message: SUCCESS_TOASTS[key] };
  if (Object.prototype.hasOwnProperty.call(Message, key))
    return { type: "error", message: Message[key as keyof typeof Message] };
  return null;
}

// Xabar matni -> Message enum kaliti (redirect URL'i uchun). Topilmasa SOMETHING_WENT_WRONG.
export function toastKeyOf(message: string): string {
  const key = (Object.keys(Message) as (keyof typeof Message)[]).find(
    (name) => Message[name] === message,
  );
  return key ?? "SOMETHING_WENT_WRONG";
}

// Redirect manzili + toast kaliti: withToast("/admin", "PRODUCT_CREATED") -> "/admin?toast=PRODUCT_CREATED".
export function withToast(path: string, key: string): string {
  return `${path}?toast=${encodeURIComponent(key)}`;
}

// MIDDLEWARE (router-admin): ?toast= kalitini res.locals.toast ga aylantiradi, header.ejs uni <body data-toast> ga yozadi.
export function adminToastMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.locals.toast = resolveAdminToast(req.query.toast);
  next();
}

// So'rov brauzer sahifasi uchunmi (HTML) yoki axios/JSON uchunmi. axios "application/json" ni birinchi yuboradi.
export function prefersHtml(req: Request): boolean {
  return req.accepts(["html", "json"]) === "html";
}
