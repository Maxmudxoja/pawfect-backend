// OXIRGI MIDDLEWARE'LAR (app.ts da router'lardan KEYIN ulanadi):
// notFoundHandler — hech bir route mos kelmasa 404; errorHandler — next(err) yoki body-parser xatolari.
// Javobga hech qachon stack trace chiqmaydi: to'liq xato faqat server log'ida.
// Admin (EJS) sahifalari uchun brauzer HTML kutadi -> "error" EJS sahifasi (brend uslubida, status kodi saqlanadi);
// qolgan hammasi (SPA API, admin axios so'rovlari) -> Errors formatidagi JSON: { code, message }.
import { NextFunction, Request, Response } from "express";
import Errors, { HttpCode, Message } from "../Errors";
import { prefersHtml } from "./adminToast";

// So'rov admin panelning HTML sahifasi uchunmi: /admin bilan boshlanadi va brauzer HTML'ni JSON'dan afzal ko'radi
// (axios "application/json" ni birinchi yuboradi, shuning uchun admin JSON endpoint'lari JSON oladi).
function wantsAdminHtml(req: Request): boolean {
  return req.originalUrl.startsWith("/admin") && prefersHtml(req);
}

// Javob yuboradi: admin sahifasi bo'lsa "error" sahifasi, aks holda JSON. Status har doim xato kodi.
// Sahifani render qilishning o'zi xato bersa — oddiy matn (xato ushlagich ichida yana xato chiqmasligi uchun).
function sendError(req: Request, res: Response, code: HttpCode, message: string) {
  if (wantsAdminHtml(req)) {
    res.render("error", { code, message }, (renderErr, html) => {
      if (renderErr) {
        console.error("Error page render failed", renderErr);
        res.status(code).type("text/plain").send(message);
      } else res.status(code).send(html);
    });
  } else {
    res.status(code).json({ code, message });
  }
}

// Hech bir route mos kelmadi (mavjud bo'lmagan yo'l yoki uploads/ dagi yo'q fayl) -> 404.
export function notFoundHandler(req: Request, res: Response) {
  const message = wantsAdminHtml(req)
    ? Message.PAGE_NOT_FOUND
    : Message.ROUTE_NOT_FOUND;
  sendError(req, res, HttpCode.NOT_FOUND, message);
}

// Umumiy xato ushlagich (4 ta argument bo'lgani uchun Express uni error handler deb taniydi).
// - buzilgan JSON (body-parser "entity.parse.failed") -> 400 INVALID_JSON
// - juda katta body ("entity.too.large") -> 413
// - boshqa body-parser 4xx xatolari -> 400
// - Errors -> o'z code/message i; qolgan hammasi -> 500 SOMETHING_WENT_WRONG.
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  console.error(`Error handler: ${req.method} ${req.originalUrl}`, err);
  // Javob allaqachon yuborila boshlagan bo'lsa, Express'ning o'ziga topshiriladi (ulanishni yopadi).
  if (res.headersSent) return next(err);

  if (err instanceof Errors)
    return sendError(req, res, err.code, err.message);
  if (err?.type === "entity.parse.failed")
    return sendError(req, res, HttpCode.BAD_REQUEST, Message.INVALID_JSON);
  if (err?.type === "entity.too.large")
    return sendError(req, res, HttpCode.PAYLOAD_TOO_LARGE, Message.PAYLOAD_TOO_LARGE);
  if (typeof err?.status === "number" && err.status >= 400 && err.status < 500)
    return sendError(req, res, HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

  sendError(req, res, Errors.standard.code, Errors.standard.message);
}
