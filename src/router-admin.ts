// Do'kon admini (SHOP) uchun BSSR router. app.ts da `app.use("/admin", routerAdmin)` bilan ulangan,
// shuning uchun bu yerdagi barcha yo'llar "/admin" dan boshlanadi. Javoblar asosan EJS sahifa (res.render) yoki redirect.
// Auth: express-session (req.session.member) orqali, JWT emas.
import express from "express";
const routerAdmin = express.Router();

import restaurantController from "./controllers/restaurant_controller";
import productController from "./controllers/product_controller";
import bookingController from "./controllers/booking_controller";
import makeUploader from "./libs/utils/uploader";
import { adminToastMiddleware } from "./libs/utils/adminToast";

// Har admin so'rovida ?toast=KALIT oq ro'yxatdan res.locals.toast ga aylantiriladi (header.ejs uni sahifada toast qilib ko'rsatadi).
routerAdmin.use(adminToastMiddleware);

/** Admin auth va bosh sahifa (nomlar Burak'dan: restaurantController, verifyRestaurant) */

// routerAdmin objectiga GET /admin/ kelsa goHome: login qilingan SHOP uchun "dashboard", aks holda "home" EJS sahifasini render qiladi.
routerAdmin.get(`/`, restaurantController.goHome);

// GET /admin/login kelsa getLogin "login" sahifasini ko'rsatadi.
// POST /admin/login kelsa processLogin req.body dan login ma'lumotini tekshiradi, userni req.session.member ga saqlaydi
// va /admin (dashboard) ga redirect qiladi. Xato bo'lsa login sahifasi xato kodi va xato toast bilan qayta ko'rsatiladi.
routerAdmin
  .get(`/login`, restaurantController.getLogin)
  .post(`/login`, restaurantController.processLogin);

// GET /admin/signup kelsa getSignup "signup" sahifasini ko'rsatadi.
// POST /admin/signup kelsa avval makeUploader("members") multer "memberImage" faylini ./uploads/members ga saqlab req.file ga qo'yadi,
// keyin processSignup rasm majburiyligini tekshiradi, body whitelist qilinadi, memberType = SHOP bilan admin yaratadi,
// sessionga saqlaydi va /admin (dashboard) ga redirect qiladi.
routerAdmin
  .get(`/signup`, restaurantController.getSignup)
  .post(
    `/signup`,
    makeUploader("members").single("memberImage"),
    restaurantController.processSignup,
  );

// GET /admin/logout kelsa logout sessionni yo'q qiladi (session.destroy) va /admin ga redirect qiladi.
routerAdmin.get(`/logout`, restaurantController.logout);
// GET /admin/check-me kelsa checkAuthsession sessionda member bor-yo'qligini tekshirib, JSON { memberNick } yoki 401 JSON qaytaradi (test uchun).
routerAdmin.get(`/check-me`, restaurantController.checkAuthsession);

/** Products**/

// GET /admin/product/all kelsa avval verifyRestaurant middleware ishlaydi: session'dagi member SHOP (do'kon admini) ekanini tekshiradi,
// to'g'ri bo'lsa req.member ga yozib next() qiladi, aks holda sahifa so'rovini /admin/login ga (toast bilan) yuboradi, axios so'roviga 401 JSON qaytaradi.
// Keyin getAllProducts o'chirilmagan (DELETE emas) mahsulotlarni olib "products" EJS sahifasida render qiladi.
routerAdmin.get(
  `/product/all`,
  restaurantController.verifyRestaurant,
  productController.getAllProducts,
);
// POST /admin/product/create kelsa: 1) verifyRestaurant admin (SHOP) ni tekshiradi,
// 2) makeUploader("products") multer "productImages" dan 5 tagacha rasmni ./uploads/products ga saqlab req.files ga qo'yadi,
// 3) createNewProduct req.body dan faqat ruxsat etilgan maydonlarni oladi (whitelist + tekshiruv), rasm yo'llarini qo'shib
//    yangi mahsulot yaratadi va JSON qaytaradi: 201 { data } yoki xato { code, message } (sahifa axios FormData bilan yuboradi).
routerAdmin.post(
  "/product/create",
  restaurantController.verifyRestaurant,
  makeUploader("products").array("productImages", 5),
  productController.createNewProduct,
);
// POST /admin/product/:id kelsa verifyRestaurant tekshiradi, keyin updateChosenProduct
// URL'dagi id bo'yicha mahsulotni whitelist qilingan req.body (masalan productStatus) bilan yangilab JSON qaytaradi.
routerAdmin.post(
  `/product/:id`,
  restaurantController.verifyRestaurant,
  productController.updateChosenProduct,
);

/** Booking (grooming jadvali) **/

// GET /admin/booking/schedule?date=YYYY-MM-DD kelsa verifyRestaurant admin (SHOP) ni tekshiradi, keyin getSchedule
// shu kunning (default: bugun, Koreya vaqti) jadvalini "schedule" EJS sahifasida render qiladi:
// ustunlar = shu kuni ishlaydigan groomerlar, qatorlar = 30 daqiqalik vaqtlar, bronlar o'z ustun va qatorlarida.
routerAdmin.get(
  "/booking/schedule",
  restaurantController.verifyRestaurant,
  bookingController.getSchedule,
);

// POST /admin/booking/status kelsa verifyRestaurant admin (SHOP) ni tekshiradi, keyin updateBookingStatusByAdmin
// body'dagi { bookingId, bookingStatus, groomerNote? } bo'yicha bron statusini BOOKING_TRANSITIONS ga ko'ra o'zgartiradi
// (BOOKED->CHECKED_IN, CHECKED_IN->DONE (+petCareNotes, +1 ball), BOOKED->CANCELLED, BOOKED->NO_SHOW (30 daqiqadan keyin))
// va JSON { data } qaytaradi. CANCELLED / NO_SHOW da slotlar o'chiriladi (vaqt yana bo'shaydi).
routerAdmin.post(
  "/booking/status",
  restaurantController.verifyRestaurant,
  bookingController.updateBookingStatusByAdmin,
);

/** Users Member controller**/
// GET /admin/user/all kelsa verifyRestaurant tekshiradi, keyin getUsers barcha userlarni olib "users" EJS sahifasida render qiladi.
routerAdmin.get(
  "/user/all",
  restaurantController.verifyRestaurant,
  restaurantController.getUsers,
);

// POST /admin/user/edit kelsa verifyRestaurant tekshiradi, keyin updateChosenUser
// req.body dagi _id bo'yicha tanlangan userni (masalan memberStatus) yangilab JSON qaytaradi.
routerAdmin.post(
  "/user/edit",
  restaurantController.verifyRestaurant,
  restaurantController.updateChosenUser,
);
export default routerAdmin;
