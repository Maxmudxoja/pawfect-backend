// SPA (React) uchun REST API router. app.ts da `app.use("/", router)` bilan ulangan,
// shuning uchun bu yerdagi barcha yo'llar "/" dan boshlanadi. Javoblar JSON ko'rinishida qaytadi.
// Auth: cookie'dagi "accessToken" (JWT) orqali.
import express from "express";
const router = express.Router();
import uploader from "./libs/utils/uploader";

import memberController from "./controllers/member_controller";
import productController from "./controllers/product_controller";
import orderController from "./controllers/order_controller";
import petController from "./controllers/pet_controller";
import serviceController from "./controllers/service_controller";
import groomerController from "./controllers/groomer_controller";
import bookingController from "./controllers/booking_controller";
import notificationController from "./controllers/notification_controller";

/** MEMBER */
// GET /member/shop kelsa memberController.getRestaurant ishga tushadi: memberService orqali do'kon (SHOP admin)
// ommaviy profilini bazadan oladi va JSON qaytaradi. Login kerak emas.
router.get("/member/shop", memberController.getRestaurant);
// POST /member/login kelsa memberController.login ishga tushadi: req.body dan nick/parolni oladi,
// memberService.login tekshiradi, authService token yaratadi, uni "accessToken" cookie'ga yozadi va member + tokenni qaytaradi.
router.post(`/member/login`, memberController.login);

// POST /member/signup kelsa memberController.signup ishga tushadi: req.body dan yangi user yaratadi,
// token yaratib cookie'ga yozadi va 201 status bilan member + tokenni qaytaradi.
router.post(`/member/signup`, memberController.signup);

// POST /member/logout kelsa avval verifyAuth middleware ishlaydi: cookie'dagi tokenni tekshirib req.member ga yozadi,
// token bo'lmasa yoki noto'g'ri bo'lsa 401 qaytaradi. O'tsa, logout cookie'ni o'chiradi (maxAge: 0).
router.post(
  "/member/logout",
  memberController.verifyAuth,
  memberController.logout,
);

// GET /member/detail kelsa verifyAuth userni tekshirib req.member ga joylaydi,
// keyin getMemberDetail req.member orqali o'sha userning to'liq ma'lumotini bazadan olib qaytaradi.
router.get(
  "/member/detail",
  memberController.verifyAuth,
  memberController.getMemberDetail,
);

// POST /member/update kelsa: 1) verifyAuth userni tekshiradi,
// 2) uploader("members") multer middleware "memberImage" nomli bitta faylni ./uploads/members ga saqlab req.file ga qo'yadi,
// 3) updateMember req.body + rasm yo'li bilan req.member ning ma'lumotlarini yangilaydi.
router.post(
  "/member/update",
  memberController.verifyAuth,
  uploader("members").single("memberImage"),
  memberController.updateMember,
);

// GET /member/top-users kelsa getTopUsers eng faol (top) userlar ro'yxatini qaytaradi. Login kerak emas.
router.get("/member/top-users", memberController.getTopUsers);

/** Product */

// GET /product/all kelsa getProducts ishga tushadi: req.query dan page, limit, order, productCollection, productTarget, search ni
// tekshirib (berilmasa standart, noto'g'ri bo'lsa 400) filter (inquiry) tuzadi va mahsulotlar ro'yxatini qaytaradi. Login kerak emas.
router.get("/product/all", productController.getProducts);

// GET /product/:id kelsa avval retrieveAuth ishlaydi: token bo'lsa req.member ga userni yozadi, bo'lmasa ham davom etadi (login ixtiyoriy).
// Keyin getProduct id bo'yicha bitta mahsulotni qaytaradi; memberId bo'lsa (masalan ko'rishlar sonini hisoblash uchun) service'ga beriladi.
router.get(
  "/product/:id",
  memberController.retrieveAuth,
  productController.getProduct,
);

/** Order*/

// POST /order/create kelsa verifyAuth userni tekshiradi, keyin createOrder req.body dagi [{ productId, itemQuantity }]
// bilan yangi buyurtma (PAUSE) yaratadi. Narx (itemPrice), yetkazish va orderTotal clientdan olinmaydi — server bazadan hisoblaydi.
router.post(
  "/order/create",
  memberController.verifyAuth,
  orderController.createOrder,
);

// GET /order/all kelsa verifyAuth userni tekshiradi, keyin getMyOrders req.query dan page, limit (default 1/10, max 50)
// va ixtiyoriy orderStatus ni olib faqat shu userning (req.member) buyurtmalarini qaytaradi.
router.get(
  "/order/all",
  memberController.verifyAuth,
  orderController.getMyOrders,
);

// POST /order/update kelsa verifyAuth userni tekshiradi, keyin updateOrder req.body (orderId, yangi status)
// bo'yicha shu userning buyurtmasini ORDER_TRANSITIONS ga ko'ra yangilaydi (PAUSE->PROCESS / PAUSE->DELETE / PROCESS->FINISH,
// boshqasi 400). PAUSE->PROCESS (to'lov) da har item stocki atomik kamayadi (yetmasa 409, status o'zgarmaydi) va +1 ball.
router.post(
  "/order/update",
  memberController.verifyAuth,
  orderController.updateOrder,
);

/** Pet */

// POST /pet/create kelsa: 1) verifyAuth userni tekshiradi,
// 2) uploader("pets") multer middleware "petImage" nomli bitta faylni ./uploads/pets ga saqlab req.file ga qo'yadi,
// 3) createPet req.body dan faqat ruxsat etilgan maydonlarni olib, ownerId = req.member._id bilan yangi pet yaratadi (201).
router.post(
  "/pet/create",
  memberController.verifyAuth,
  uploader("pets").single("petImage"),
  petController.createPet,
);

// GET /pet/my kelsa verifyAuth userni tekshiradi, keyin getMyPets faqat shu userning
// ACTIVE pet'larini createdAt bo'yicha (yangisi oldin) qaytaradi.
router.get("/pet/my", memberController.verifyAuth, petController.getMyPets);

// GET /pet/:id kelsa verifyAuth userni tekshiradi, keyin getPet id bo'yicha bitta pet'ni qaytaradi.
// Pet boshqa userniki, DELETE bo'lgan yoki id noto'g'ri bo'lsa 404.
// DIQQAT: bu route /pet/my dan KEYIN turishi shart, aks holda "my" so'zi :id sifatida ushlanib qoladi.
router.get("/pet/:id", memberController.verifyAuth, petController.getPet);

// POST /pet/update kelsa: 1) verifyAuth userni tekshiradi, 2) uploader("pets") yangi rasm bo'lsa saqlaydi,
// 3) updatePet body'dagi _id bo'yicha shu userning ACTIVE pet'ini yangilaydi.
// petCareNotes, petVaccinations, ownerId, petStatus body'da kelsa ham e'tiborsiz qoldiriladi.
router.post(
  "/pet/update",
  memberController.verifyAuth,
  uploader("pets").single("petImage"),
  petController.updatePet,
);

// POST /pet/delete kelsa verifyAuth userni tekshiradi, keyin removePet body'dagi petId bo'yicha
// shu userning pet'ini soft delete qiladi (petStatus = DELETE, bazadan o'chmaydi).
router.post("/pet/delete", memberController.verifyAuth, petController.removePet);

// POST /pet/vaccination/add kelsa verifyAuth userni tekshiradi, keyin addVaccination body'dagi
// { petId, vaccineName, vaccinatedAt, nextDueAt? } ni $push bilan shu userning pet'i petVaccinations ga qo'shadi.
// vaccinatedAt kelajakda bo'lsa yoki nextDueAt vaccinatedAt dan oldin bo'lsa 400.
router.post(
  "/pet/vaccination/add",
  memberController.verifyAuth,
  petController.addVaccination,
);

/** Service */

// GET /service/all kelsa getServices ishga tushadi: faqat ACTIVE xizmatlarni qaytaradi,
// ixtiyoriy ?serviceCategory=GROOMING|BATH|CARE bo'yicha filtrlaydi. Login kerak emas.
router.get("/service/all", serviceController.getServices);

// GET /service/:id kelsa avval retrieveAuth ishlaydi: token bo'lsa req.member ga userni yozadi, bo'lmasa ham davom etadi (login ixtiyoriy).
// Keyin getService id bo'yicha bitta ACTIVE xizmatni qaytaradi; login bo'lgan user birinchi marta ochsa View (SERVICE) yoziladi.
// ACTIVE bo'lmasa yoki id noto'g'ri bo'lsa 404.
router.get(
  "/service/:id",
  memberController.retrieveAuth,
  serviceController.getService,
);

/** Groomer */

// GET /groomer/all kelsa getGroomers faqat ACTIVE groomerlarni ish jadvali (workDays, workStart, workEnd) bilan qaytaradi. Login kerak emas.
router.get("/groomer/all", groomerController.getGroomers);

/** Booking */

// GET /booking/availability kelsa verifyAuth userni tekshiradi, keyin getAvailability req.query dagi
// serviceId, petId, date (YYYY-MM-DD, Koreya vaqti) va ixtiyoriy groomerId bo'yicha bo'sh vaqtlarni hisoblaydi:
// davomiylik = xizmat narxlari[pet o'lchami], har ACTIVE groomerning ish soatlari ichida har 30 daqiqada nomzod,
// bookingSlots da band bo'lmaganlari va hozirdan kamida 60 daqiqa keyingilari qaytariladi (vaqt bo'yicha saralangan).
router.get(
  "/booking/availability",
  memberController.verifyAuth,
  bookingController.getAvailability,
);

// POST /booking/create kelsa verifyAuth userni tekshiradi, keyin createBooking body'dagi petId, serviceId, groomerId, startAt,
// memberRequest bilan bron yaratadi. Narx, davomiylik, endAt server tomonidan hisoblanadi (body'dagisi e'tiborsiz).
// Vaqt 30 daqiqalik slotlarga bo'linib bookingSlots ga yoziladi; UNIQUE index tufayli band vaqt -> 409.
router.post(
  "/booking/create",
  memberController.verifyAuth,
  bookingController.createBooking,
);

// GET /booking/my kelsa verifyAuth userni tekshiradi, keyin getMyBookings req.query dagi bookingStatus YOKI scope
// (upcoming | past | cancelled; ikkalasi birga -> 400), page, limit bo'yicha faqat shu userning bronlarini
// petData, serviceData, groomerData ($lookup) bilan qaytaradi.
// BOOKED / CHECKED_IN (scope=upcoming) -> eng yaqini tepada, qolganlari -> eng yangisi tepada.
router.get(
  "/booking/my",
  memberController.verifyAuth,
  bookingController.getMyBookings,
);

// POST /booking/cancel kelsa verifyAuth userni tekshiradi, keyin cancelBooking body'dagi bookingId bo'yicha
// shu userning bronini BOOKING_TRANSITIONS ga ko'ra CANCELLED qiladi (boshlanishiga 120 daqiqadan kam qolgan bo'lsa 400)
// va bronning bookingSlots yozuvlarini o'chiradi — vaqt yana bo'shaydi.
router.post(
  "/booking/cancel",
  memberController.verifyAuth,
  bookingController.cancelBooking,
);

/** Notification */

// GET /notification/my kelsa verifyAuth userni tekshiradi, keyin getMyNotifications req.query dagi isRead, page, limit bo'yicha
// faqat shu userning bildirishnomalarini qaytaradi (yangisi tepada). Bildirishnomalarni src/jobs dagi ishlar yozadi.
router.get(
  "/notification/my",
  memberController.verifyAuth,
  notificationController.getMyNotifications,
);

// GET /notification/unread-count kelsa verifyAuth userni tekshiradi (token yo'q -> 401), keyin getUnreadCount
// faqat shu userning o'qilmagan (isRead: false) bildirishnomalari sonini { count } ko'rinishida qaytaradi (masalan qo'ng'iroqcha belgisi uchun).
router.get(
  "/notification/unread-count",
  memberController.verifyAuth,
  notificationController.getUnreadCount,
);

// POST /notification/read kelsa verifyAuth userni tekshiradi, keyin readNotification body'dagi { notificationId } ni
// yoki { all: true } bo'lsa shu userning barcha o'qilmagan bildirishnomalarini isRead = true qiladi.
router.post(
  "/notification/read",
  memberController.verifyAuth,
  notificationController.readNotification,
);

// POST /notification/read-all kelsa verifyAuth userni tekshiradi, keyin readAllNotifications faqat shu userning
// barcha o'qilmagan bildirishnomalarini isRead = true qiladi va { modifiedCount } qaytaradi.
router.post(
  "/notification/read-all",
  memberController.verifyAuth,
  notificationController.readAllNotifications,
);

export default router;
