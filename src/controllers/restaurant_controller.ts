// RESTAURANT CONTROLLER (Admin / BSSR, do'kon admini — SHOP; fayl va nom Burak'dan qolgan): EJS sahifalarni render qiladi, session orqali admin auth'ni boshqaradi.
// Xato bo'lsa: sahifa xato toast bilan qayta render qilinadi yoki ?toast= kaliti bilan redirect (alert() ishlatilmaydi);
// axios so'rovlari JSON oladi.
import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import {
  AdminMemberUpdateInput,
  AdminRequest,
  LoginInput,
  MemberInput,
} from "../libs/types/member";
import { MemberStatus, MemberType } from "../libs/enums/member_enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { parseLoginInput } from "../libs/utils/loginInput";
import { removeUploadedFiles } from "../libs/utils/removeUploadedFiles";
import { prefersHtml, toastKeyOf, withToast } from "../libs/utils/adminToast";
import BookingService from "../models/Booking.service";
import ProductService from "../models/Product.service";
import GroomerService from "../models/Groomer.service";
import { DASHBOARD_NEXT_LIMIT } from "../libs/enums/booking_enum";
import { LOW_STOCK_THRESHOLD } from "../libs/enums/product_enum";
import { toKstParts, todayKst, weekdayOf } from "../libs/utils/kst";

const memberService = new MemberService();
const bookingService = new BookingService();
const productService = new ProductService();
const groomerService = new GroomerService();
const restaurantController: T = {};

// GET /admin -> login qilingan SHOP uchun "dashboard" (bugungi KST yig'ma: bronlar, "Next up", kam qolgan mahsulotlar,
// bugun ishlaydigan groomerlar — hammasi faqat o'qish), aks holda "home" (kirish sahifasi).
// Dashboard ma'lumotini olishda xato bo'lsa — "error" sahifasi (status kodi saqlanadi).
restaurantController.goHome = async (req: AdminRequest, res: Response) => {
  try {
    console.log("Go Home");
    const member = req.session?.member;
    if (member?.memberType !== MemberType.SHOP) return res.render(`home`);

    const now = new Date();
    const today = todayKst();
    const [summary, nextBookings, lowStock, groomers] = await Promise.all([
      bookingService.getDashboardSummary(today),
      bookingService.getNextBookings(now, DASHBOARD_NEXT_LIMIT),
      productService.getLowStockProducts(),
      groomerService.getWorkingGroomers(today),
    ]);

    res.render(`dashboard`, {
      member,
      greeting: greetingFor(toKstParts(now).minutes),
      dateLabel: kstDateLabel(today),
      summary,
      nextBookings,
      lowStock,
      groomers,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
    });
  } catch (err) {
    console.log("Error go home ", err);
    const error = err instanceof Errors ? err : Errors.standard;
    res.status(error.code).render(`error`, {
      code: error.code,
      message: error.message,
    });
  }
};

// GET /admin/signup -> "signup" sahifasini render qiladi.
restaurantController.getSignup = (req: Request, res: Response) => {
  try {
    console.log("Get Sign Up");
    res.render(`signup`);
  } catch (err) {
    console.log("Error get signup ", err);
    res.redirect(`/admin`);
  }
};

// GET /admin/login -> "login" sahifasini render qiladi.
restaurantController.getLogin = (req: Request, res: Response) => {
  try {
    console.log("Get Login");
    res.render(`login`);
  } catch (err) {
    console.log("Error get login ", err);
    res.redirect(`/admin`);
  }
};

// POST /admin/signup -> rasm majburiy (bo'lmasa IMAGE_REQUIRED). Body WHITELIST: faqat memberNick, memberPhone, memberPassword,
// memberAddress, memberDesc olinadi; memberType server tomonda SHOP qilib qo'yiladi (memberStatus, memberPoints kelsa ham tashlanadi).
// Natija req.session.member ga yoziladi, session saqlangach /admin (dashboard) ga redirect. Xato bo'lsa yuklangan rasm o'chiriladi.
restaurantController.processSignup = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    console.log("Process Sign Up");
    const file = req.file;
    if (!file) throw new Errors(HttpCode.BAD_REQUEST, Message.IMAGE_REQUIRED);

    const body = req.body ?? {};
    const newMember: MemberInput = {
      memberNick: trimText(body.memberNick),
      memberPhone: trimText(body.memberPhone),
      memberPassword: body.memberPassword,
      memberType: MemberType.SHOP,
      memberImage: file.path.replace(/\\/g, "/"),
    };
    if (body.memberAddress !== undefined)
      newMember.memberAddress = trimText(body.memberAddress);
    if (body.memberDesc !== undefined)
      newMember.memberDesc = trimText(body.memberDesc);

    const result = await memberService.processSignup(newMember);

    req.session.member = result;
    req.session.save(function () {
      res.redirect("/admin");
    });
  } catch (err) {
    console.log("Error processing sign up ", err);
    removeUploadedFiles(req); // so'rov bajarilmadi -> yuklangan rasm(lar) o'chiriladi
    // Signup sahifasi xato kodi bilan (masalan 409 SHOP_ALREADY_EXISTS) qayta ko'rsatiladi: xato toast'da,
    // nick / telefon / manzil saqlanadi (parol va rasm emas). Faqat o'zimizning Errors xabarlari (ichki xato matni chiqmaydi).
    const error = err instanceof Errors ? err : Errors.standard;
    const body = req.body ?? {};
    res.status(error.code).render("signup", {
      toast: { type: "error", message: error.message },
      form: {
        memberNick: formText(body.memberNick),
        memberPhone: formText(body.memberPhone),
        memberAddress: formText(body.memberAddress),
      },
    });
  }
};

// POST /admin/login -> faqat ACTIVE SHOP member: nick/parolni tekshiradi, req.session.member ga yozadi, saqlangach /admin (dashboard) ga redirect qiladi.
restaurantController.processLogin = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    console.log("Process Login");

    // Parol log'ga yozilmaydi; body'dan faqat nick va parol olinadi, satr bo'lmasa yoki bo'sh bo'lsa 400.
    const input: LoginInput = parseLoginInput(req.body);
    const result = await memberService.processLogin(input);

    req.session.member = result;
    req.session.save(function () {
      res.redirect("/admin");
    });
  } catch (err) {
    console.log("Error processing login ", err);
    // Login sahifasi xato kodi bilan (masalan 404, 401) qayta ko'rsatiladi: xato toast'da, kiritilgan nick saqlanadi (parol emas).
    // Faqat o'zimizning Errors xabarlari ko'rsatiladi, ichki xato matni chiqmaydi. Session yaratilmaydi.
    const error = err instanceof Errors ? err : Errors.standard;
    res.status(error.code).render("login", {
      toast: { type: "error", message: error.message },
      form: { memberNick: formText(req.body?.memberNick) },
    });
  }
};

// GET /admin/logout -> session.destroy bilan sessionni o'chiradi va /admin ga "Signed out" toast bilan qaytaradi.
restaurantController.logout = async (req: AdminRequest, res: Response) => {
  try {
    console.log("Process Logout");

    req.session.destroy(function () {
      res.redirect(withToast("/admin", "SIGNED_OUT"));
    });
  } catch (err) {
    console.log("Error processing logout ", err);
    res.redirect(`/admin`);
  }
};

// GET /admin/user/all -> barcha USER larni (yangisi tepada) olib "users" sahifasiga { users } qilib beradi.
// Xato bo'lsa dashboard'ga xato toast bilan qaytariladi.
restaurantController.getUsers = async (req: Request, res: Response) => {
  try {
    console.log("Get Users");
    const result = await memberService.getUsers();
    res.render("users", { users: result });
  } catch (err) {
    console.log("Error Get Users ", err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.redirect(withToast("/admin", toastKeyOf(message)));
  }
};

// POST /admin/user/edit -> body: { _id, memberStatus }. Faqat shu ikki maydon olinadi (whitelist): memberType, memberPoints
// va boshqalar kelsa ham e'tiborsiz qoladi. memberStatus faqat ACTIVE yoki BLOCK, aks holda 400. JSON { data } qaytaradi.
restaurantController.updateChosenUser = async (req: Request, res: Response) => {
  try {
    console.log("Update Chosen Users");
    const body = req.body ?? {};
    if (
      body.memberStatus !== MemberStatus.ACTIVE &&
      body.memberStatus !== MemberStatus.BLOCK
    )
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

    const input: AdminMemberUpdateInput = {
      _id: body._id,
      memberStatus: body.memberStatus,
    };
    const result = await memberService.updateChosenUser(input);
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error updateChosenUser ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /admin/check-me -> session'da member bormi tekshirib, nickni yoki NOT_AUTHENTICATED ni alert qiladi (test uchun).
restaurantController.checkAuthsession = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    console.log("Check Auth Session");

    if (req.session?.member)
      res.status(HttpCode.OK).json({ memberNick: req.session.member.memberNick });
    else
      res
        .status(HttpCode.UNAUTHORIZED)
        .json({ code: HttpCode.UNAUTHORIZED, message: Message.NOT_AUTHENTICATED });
  } catch (err) {
    console.log("Error check auth session ", err);
    res.status(Errors.standard.code).json(Errors.standard);
  }
};

// MIDDLEWARE: session'dagi member SHOP turida bo'lsa req.member ga yozib next() qiladi (keyingi handler ishlaydi).
// Aks holda: brauzer sahifasi (HTML) -> /admin/login ga "You are not logged in" toast bilan redirect;
// axios / JSON so'rov -> 401 JSON (sahifadagi JS toast ko'rsatib login sahifasiga yuboradi).
restaurantController.verifyRestaurant = (
  req: AdminRequest,
  res: Response,
  next: NextFunction,
) => {
  console.log("Verify Shop admin");

  if (req.session?.member?.memberType === MemberType.SHOP) {
    req.member = req.session.member;
    next();
  } else if (prefersHtml(req)) {
    res.redirect(withToast("/admin/login", "NOT_AUTHENTICATED"));
  } else {
    res
      .status(HttpCode.UNAUTHORIZED)
      .json({ code: HttpCode.UNAUTHORIZED, message: Message.NOT_AUTHENTICATED });
  }
};

// Formadan kelgan qiymat satr bo'lsa bo'shliqlardan tozalaydi; satr bo'lmasa (obyekt, massiv) bo'sh satr —
// keyin mongoose required tekshiruvi 400 qaytaradi.
function trimText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// Xatodan keyin formaga qaytariladigan qiymat: faqat satr, bo'shliqsiz, 100 belgigacha (EJS <%= %> uni escape qiladi).
function formText(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

// Dashboard salomlashuvi KST soatiga qarab (kun boshidan daqiqalar).
function greetingFor(minutes: number): string {
  if (minutes < 12 * 60) return "Good morning";
  if (minutes < 18 * 60) return "Good afternoon";
  return "Good evening";
}

// "2026-12-11" -> "Friday, December 11" (hafta kuni KST sanasidan, server mintaqasiga bog'liq emas).
function kstDateLabel(date: string): string {
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [, month, day] = date.split("-").map(Number);
  return `${WEEKDAYS[weekdayOf(date)]}, ${MONTHS[month - 1]} ${day}`;
}

export default restaurantController;
