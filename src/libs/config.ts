// UMUMIY SOZLAMALAR (config) va yordamchi funksiyalar.

// JWT token va accessToken cookie amal qilish muddati (soatda): 24 soat.
export const AUTH_TIMER = 24;

// Auth cookie'lari (accessToken va admin session) uchun umumiy sozlama. httpOnly: JS (XSS) cookie'ni o'qiy olmaydi;
// secure: production'da cookie faqat HTTPS orqali yuboriladi. NODE_ENV chaqirilgan paytda o'qiladi (dotenv'dan keyin).
// sameSite "lax": brauzer bu cookie'ni boshqa saytdan yuborilgan POST/fetch so'rovlariga qo'shmaydi, shuning uchun begona sayt
// admin yoki user nomidan /admin/... yoki /member/... ga ma'lumot o'zgartiruvchi so'rov (CSRF) yubora olmaydi. Cookie faqat
// link bosib o'tilganda (GET navigatsiya) yuboriladi, GET so'rovlar esa hech narsani o'zgartirmaydi.
export const authCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
});

// morgan log formati: so'rov method, url, javob vaqti va status kodi.
export const MORGAN_FORMAT = `:method :url :response-time ms [:status] \n`;

import mongoose from "mongoose";

// strictQuery: query filtridagi schema'da yo'q maydonlar e'tiborsiz qoldiriladi (Mongoose 6 dagi joriy xatti-harakat).
// Aniq yozib qo'yilgan: Mongoose 7 default'ni false ga o'zgartiradi — yangilanganda filtrlar jimgina o'zgarib qolmasin.
// Bu fayl barcha service'lar orqali yuklanadi (server, jobs, seed skriptlari), shuning uchun sozlama hamma joyda amal qiladi.
mongoose.set("strictQuery", true);
// String ko'rinishidagi id ni mongoose ObjectId ga o'giradi (bazada qidirish uchun).
// Agar allaqachon ObjectId bo'lsa, o'zgartirmasdan qaytaradi.
export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};
