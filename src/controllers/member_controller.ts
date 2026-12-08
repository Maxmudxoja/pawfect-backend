// MEMBER CONTROLLER (SPA / React): HTTP qatlami. Vazifasi: req dan ma'lumotni olish -> service'ga berish -> javobni JSON qilib qaytarish.
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import {
  ExtendedRequest,
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberType } from "../libs/enums/member_enum";
import AuthService from "../models/Auth.Service";
import { AUTH_TIMER, authCookieOptions } from "../libs/config";
import { removeUploadedFiles } from "../libs/utils/removeUploadedFiles";

const memberService = new MemberService();
// Barcha handler'lar shu objectga metod sifatida qo'shiladi va router'da memberController.xxx ko'rinishida ishlatiladi.
const memberController: T = {};
const authService = new AuthService();

// GET /member/restaurant -> restoran ma'lumotini qaytaradi.
memberController.getRestaurant = async (req: Request, res: Response) => {
  try {
    console.log("getRestaurant");
    const result = await memberService.getRestaurant();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getRestaurant ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /member/signup -> body WHITELIST (pickSignupInput): faqat memberNick, memberPhone, memberPassword, memberAddress, memberDesc.
// memberType doim USER; memberStatus, memberPoints, memberImage body'dan olinmaydi. Nick/telefon/parol satr bo'lmasa yoki bo'sh
// bo'lsa 400, band bo'lsa 400 USED_NICK_PHONE. JWT yaratib "accessToken" cookie'ga yozadi (24 soat), 201 qaytaradi.
memberController.signup = async (req: Request, res: Response) => {
  try {
    console.log(" Sign Up");

    const input = pickSignupInput(req.body ?? {}),
      result: Member = await memberService.signup(input);
    const token = await authService.createToken(result);

    setAccessTokenCookie(res, token);

    res.status(HttpCode.CREATED).json({ member: result, accessToken: token });
  } catch (err) {
    console.log("Error Sign up ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /member/login -> nick/parolni tekshiradi, token yaratib cookie'ga yozadi, { member, accessToken } qaytaradi.
memberController.login = async (req: Request, res: Response) => {
  try {
    console.log("Login");
    const input: LoginInput = req.body,
      result = await memberService.login(input),
      token = await authService.createToken(result);

    setAccessTokenCookie(res, token);

    res.status(HttpCode.OK).json({ member: result, accessToken: token });
  } catch (err) {
    console.log("Error  Login ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /member/logout -> accessToken cookie'ni bo'sh qiymat va maxAge: 0 bilan o'chiradi, { logout: true } qaytaradi.
memberController.logout = (req: ExtendedRequest, res: Response) => {
  console.log("Log out");
  // O'chirishda ham xuddi shu sozlama (sameSite, secure) beriladi, aks holda brauzer cookie'ni almashtirmasligi mumkin.
  res.cookie("accessToken", null, { ...authCookieOptions(), maxAge: 0 });
  res.status(HttpCode.OK).json({ logout: true });
  try {
  } catch (err) {
    console.log("Error  verifyAuth ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /member/detail -> verifyAuth qo'ygan req.member bo'yicha profil ma'lumotini qaytaradi.
memberController.getMemberDetail = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMemberDetail");
    const result = await memberService.getMemberDetail(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("getMemberDetail ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /member/update -> body WHITELIST qilinadi (pickProfileInput): faqat memberNick, memberPhone, memberAddress, memberDesc.
// Rasm faqat multer'dan (req.file). memberPassword, memberType, memberStatus, memberPoints, _id kelsa ham e'tiborsiz qoladi.
// Nick/telefon band bo'lsa 400 USED_NICK_PHONE. Muvaffaqiyatli bo'lsa accessToken yangi ma'lumot bilan qayta yoziladi.
memberController.updateMember = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("updateMember");
    const input = pickProfileInput(req.body ?? {});
    if (req.file) input.memberImage = req.file.path.replace(/\\/g, "/");

    const result = await memberService.updateMember(req.member, input);
    // Token ichida member ma'lumoti (nick, rasm ...) bor: eskisi qolmasligi uchun yangi token yaratib cookie qayta yoziladi.
    const token = await authService.createToken(result);
    setAccessTokenCookie(res, token);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("updateMember ", err);
    removeUploadedFiles(req); // so'rov bajarilmadi -> yuklangan rasm(lar) o'chiriladi
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /member/top-users -> eng ko'p ballga ega 4 userni qaytaradi.
memberController.getTopUsers = async (req: Request, res: Response) => {
  try {
    console.log("getTopUsers");
    const result = await memberService.getTopUsers();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("getTopUsers ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// MIDDLEWARE (login MAJBURIY): cookie'dan accessToken ni oladi, authService.checkAuth bilan tekshiradi,
// to'g'ri bo'lsa req.member ga yozib next() bilan keyingi handler'ga o'tkazadi.
// Token yo'q yoki noto'g'ri bo'lsa 401 NOT_AUTHENTICATED qaytaradi va keyingi handler ishlamaydi.
memberController.verifyAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies["accessToken"];
    if (token) {
      try {
        req.member = await authService.checkAuth(token);
      } catch {
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      }
    }
    if (!req.member)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

    next();
  } catch (err) {
    console.log("Error, verifyAuth:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// MIDDLEWARE (login IXTIYORIY): token bo'lsa va to'g'ri bo'lsa req.member ga yozadi,
// bo'lmasa yoki xato bo'lsa ham to'xtatmaydi, har doim next() chaqiradi.
memberController.retrieveAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies["accessToken"];
    if (token) req.member = await authService.checkAuth(token);

    next();
  } catch (err) {
    console.log("Error  verifyAuth ", err);
    next();
  }
};

// Signup body'sidan FAQAT ruxsat etilgan maydonlarni oladi, memberType ni USER qilib qo'yadi.
// memberNick / memberPhone / memberPassword majburiy satr (bo'sh emas), aks holda 400. Parol trim qilinmaydi.
function pickSignupInput(body: any): MemberInput {
  const { memberNick, memberPhone, memberPassword } = body;
  for (const value of [memberNick, memberPhone, memberPassword]) {
    if (typeof value !== "string" || !value.trim())
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
  }

  const input: MemberInput = {
    memberType: MemberType.USER,
    memberNick: memberNick.trim(),
    memberPhone: memberPhone.trim(),
    memberPassword: memberPassword,
  };
  for (const field of ["memberAddress", "memberDesc"] as const) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string")
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    input[field] = body[field].trim();
  }
  return input;
}

// accessToken cookie'ni yozadi: signup, login va profil yangilashda bir xil sozlama (httpOnly, sameSite, secure, 24 soat).
function setAccessTokenCookie(res: Response, token: unknown) {
  res.cookie("accessToken", token, {
    ...authCookieOptions(),
    maxAge: AUTH_TIMER * 3600 * 1000,
  });
}

// Profil body'sidan FAQAT ruxsat etilgan matn maydonlarini oladi. Kelgan maydon satr bo'lmasa 400;
// memberNick / memberPhone bo'sh bo'lsa 400 (ular majburiy). Hammasi boshidagi va oxiridagi bo'shliqdan tozalanadi.
function pickProfileInput(body: any): MemberUpdateInput {
  const input: MemberUpdateInput = {};
  const fields = [
    "memberNick",
    "memberPhone",
    "memberAddress",
    "memberDesc",
  ] as const;

  for (const field of fields) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string")
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    const value = body[field].trim();
    if ((field === "memberNick" || field === "memberPhone") && !value)
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    input[field] = value;
  }
  return input;
}

export default memberController;
