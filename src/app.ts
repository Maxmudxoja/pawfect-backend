// EXPRESS APP SOZLAMALARI. Har bir kelgan so'rov (request) shu fayldagi middleware'lardan
// yuqoridan pastga ketma-ket o'tadi: static -> body parse -> cookie -> log -> session -> views -> router.
import cors from "cors";
import express from "express";
import path, { dirname } from "path";
import router from "./router";
import routerAdmin from "./router-admin";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { MORGAN_FORMAT, authCookieOptions } from "./libs/config";
import { errorHandler, notFoundHandler } from "./libs/utils/errorHandlers";
import { formatPhone } from "./libs/utils/formatPhone";

import session from "express-session";
import ConnectMongoDB from "connect-mongodb-session";
import { T } from "./libs/types/common";

// connect-mongodb-session: session ma'lumotlarini xotirada emas, MongoDB da saqlash uchun store yaratadi.
const MongoDBStore = ConnectMongoDB(session);

// Sessionlar MongoDB dagi "sessions" collection'iga yoziladi (server qayta ishga tushsa ham login saqlanib qoladi).
const store = new MongoDBStore({
  uri: String(process.env.MONGO_URL),
  collection: "sessions",
});

/** 1-ENTRANCE **/
// express app objecti yaratiladi.
const app = express();

// TRUST_PROXY: server HTTPS'ni tugatadigan proxy (nginx, load balancer) ortida bo'lsa, ishonilgan proxy'lar soni (odatda 1).
// Shunda req.secure / req.ip X-Forwarded-* sarlavhalaridan olinadi va production'da (secure cookie) admin session cookie'si yuboriladi.
// Berilmasa yoki bo'sh bo'lsa — hech narsa o'zgarmaydi. Manfiy bo'lmagan butun son bo'lmasa server ishga tushmaydi (sozlama xatosi).
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
if (trustProxy !== undefined) app.set("trust proxy", trustProxy);
// public papkasidagi fayllar (css, js, img) to'g'ridan-to'g'ri brauzerga beriladi.
app.use(express.static(path.join(__dirname, `public`)));
// /uploads/... yo'li orqali yuklangan rasmlar (members, products, pets) ochiq beriladi.
// "X-Content-Type-Options: nosniff": brauzer faylni Content-Type'dan boshqa narsa (masalan HTML/JS) deb taxmin qilib ishga tushirmasin.
app.use(
  "/uploads",
  express.static("./uploads", {
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);
// HTML form (x-www-form-urlencoded) dan kelgan ma'lumotni req.body ga o'giradi (admin EJS formalar uchun).
app.use(express.urlencoded({ extended: true }));
// JSON body ni req.body ga o'giradi (React SPA so'rovlari uchun).
app.use(express.json());
// CORS: faqat .env dagi CLIENT_URLS ro'yxatidagi frontend'lar (vergul bilan ajratilgan) cookie bilan so'rov yubora oladi.
// Origin sarlavhasi yo'q so'rovlar (curl, server ichidan) o'tadi; ro'yxatda yo'q origin'ga Access-Control-Allow-Origin berilmaydi,
// shuning uchun brauzer begona saytga javobni o'qishga ruxsat bermaydi.
const allowedOrigins = parseClientUrls(process.env.CLIENT_URLS);
app.use(
  cors({
    credentials: true,
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) callback(null, true);
      else callback(null, false);
    },
  }),
);
// Cookie'larni o'qib req.cookies ga joylaydi (verifyAuth "accessToken" ni shu yerdan oladi).
app.use(cookieParser());
// Har bir so'rovni MORGAN_FORMAT ko'rinishida terminalga log qiladi (method, url, vaqt, status).
app.use(morgan(MORGAN_FORMAT));

/** 2-SESSIONS **/
// express-session: admin login uchun session. Brauzerga session id cookie beriladi, ma'lumot esa MongoDB store'da turadi.
app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    // httpOnly + sameSite "lax" + production'da secure (izohi: libs/config.ts authCookieOptions).
    cookie: {
      ...authCookieOptions(),
      maxAge: 1000 * 3600 * 6, //6 soat
    },
    store: store,
    // resave: false — o'zgarmagan session har so'rovda qayta yozilmaydi.
    // saveUninitialized: false — bo'sh session (login qilinmagan: SPA, curl, mehmon) bazaga yozilmaydi va cookie berilmaydi;
    // session faqat admin login/signup'da req.session.member yozilganda yaratiladi.
    resave: false,
    saveUninitialized: false,
  }),
);

// Har bir so'rovda session'dagi member res.locals.member ga qo'yiladi,
// shunda barcha EJS sahifalarda `member` o'zgaruvchisi to'g'ridan-to'g'ri ishlatiladi.
app.use(function (req, res, next) {
  const sessionInstance = req.session as T;
  res.locals.member = sessionInstance.member;
  next();
});

/** 3-VIEWS **/
// res.render("...") chaqirilganda EJS fayllar src/views papkasidan olinadi.
app.set(`views`, path.join(__dirname, `views`));
app.set(`view engine`, `ejs`);
// Barcha EJS sahifalarida ishlatiladigan ko'rinish yordamchilari (masalan telefon: 010-9121-1202).
app.locals.formatPhone = formatPhone;

/** 4-ROUTERS **/

// /admin bilan boshlanadigan so'rovlar routerAdmin ga, qolgan hammasi router ga yo'naltiriladi.
app.use(`/admin`, routerAdmin); //BSSR: EJS
app.use(`/`, router); // SPA:REACT

/** 5-ERRORS **/
// Hech bir route mos kelmasa 404, keyin umumiy xato ushlagich (buzilgan JSON -> 400, kutilmagan -> 500).
// Ikkalasi ham JSON (admin HTML sahifalari uchun alert) qaytaradi, stack trace faqat server log'ida.
app.use(notFoundHandler);
app.use(errorHandler);

// CLIENT_URLS ("http://localhost:3000,http://localhost:5173") ni ro'yxatga aylantiradi: bo'shliqlar va oxirgi "/" olib tashlanadi.
// CLIENT_URLS berilmagan yoki bo'sh bo'lsa — default http://localhost:3000.
function parseClientUrls(value: string | undefined): string[] {
  const urls = (value ?? "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter((url) => url.length > 0);
  return urls.length > 0 ? urls : ["http://localhost:3000"];
}

// TRUST_PROXY ni o'qiydi: berilmagan yoki bo'sh -> undefined (sozlama o'zgarmaydi), "0", "1", "2" ... -> son.
// Boshqa qiymat ("true", "abc", "-1") -> xato: noto'g'ri sozlama jimgina e'tiborsiz qolmasligi uchun.
function parseTrustProxy(value: string | undefined): number | undefined {
  const text = (value ?? "").trim();
  if (!text) return undefined;
  if (!/^\d+$/.test(text))
    throw new Error(
      `TRUST_PROXY must be a non-negative integer (proxy hop count), got "${value}"`,
    );
  return Number(text);
}

// app server.ts da import qilinib listen qilinadi.
export default app;
