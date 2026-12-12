// MEMBER SERVICE: member bilan bog'liq barcha business logic va bazaga murojaatlar.
// Oqim: router -> controller (req/res bilan ishlaydi) -> SERVICE (logika + baza) -> schema/model (MongoDB).
import MemberModel from "../schema/Member_model";
import {
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
  AdminMemberUpdateInput,
} from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberStatus, MemberType } from "../libs/enums/member_enum";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { removeReplacedUpload } from "../libs/utils/removeUploadedFiles";

// Controller'lar `new MemberService()` qilib shu class metodlarini chaqiradi.
class MemberService {
  private readonly memberModel;

  constructor() {
    // Member modeli class ichida saqlanadi, barcha metodlar this.memberModel orqali bazaga murojaat qiladi.
    this.memberModel = MemberModel;
  }

  /**SPA*/

  // Bazadan memberType = SHOP bo'lgan yagona do'kon akkauntini topadi (GET /member/shop). Topilmasa 404.
  public async getShop(): Promise<Member> {
    const result = await this.memberModel
      .findOne({
        memberType: MemberType.SHOP,
      })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  // SPA signup: parolni bcrypt bilan hash qiladi, yangi member yaratadi,
  // javobdan parolni olib tashlab qaytaradi. Input controller'da whitelist qilingan (memberType = USER).
  // Nick/phone band bo'lsa (unique xato, E11000) 400 USED_NICK_PHONE, validatsiya xatosi 400 BAD_REQUEST.
  public async signup(input: MemberInput): Promise<Member> {
    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

    try {
      const result = await this.memberModel.create(input);
      return toPublicMember(result);
    } catch (err: any) {
      console.error("Error , model Sign up: ", err?.message);
      if (err?.code === 11000)
        throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
      if (err instanceof mongoose.Error.ValidationError)
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }
  }

  // SPA login: 1) nick bo'yicha (DELETE bo'lmagan) memberni topadi, parolni ham olib keladi (select: false bo'lgani uchun aniq so'raladi),
  // 2) topilmasa 404, BLOCK bo'lsa 403, 3) bcrypt.compare bilan parolni tekshiradi, noto'g'ri bo'lsa 401,
  // 4) to'g'ri bo'lsa memberni qayta o'qib qaytaradi (memberPassword select: false — javobga chiqmaydi).
  public async login(input: LoginInput): Promise<Member> {
    const member = await this.memberModel
      .findOne(
        {
          memberNick: input.memberNick,
          memberStatus: { $ne: MemberStatus.DELETE },
        },
        { memberNick: 1, memberStatus: 1 },
      )
      .select("+memberPassword")
      .exec();

    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    else if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword!,
    );

    if (!isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    }

    return (await this.memberModel.findById(member._id).lean().exec()) as unknown as Member;
  }

  // Auth middleware'lari uchun: id bo'yicha FAQAT ACTIVE member'ni kerakli maydonlar bilan oladi (parolsiz).
  // id noto'g'ri, member topilmasa yoki BLOCK / DELETE bo'lsa null.
  public async getActiveMemberById(id: unknown): Promise<Member | null> {
    if (typeof id !== "string" || !mongoose.isValidObjectId(id)) return null;
    return (await this.memberModel
      .findOne({ _id: id, memberStatus: MemberStatus.ACTIVE })
      .select(
        "memberType memberStatus memberNick memberPhone memberImage memberPoints",
      )
      .lean()
      .exec()) as Member | null;
  }

  // Token'dagi member _id si bo'yicha faqat ACTIVE memberni bazadan yangidan oladi.
  public async getMemberDetail(member: Member): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOne({ _id: memberId, memberStatus: MemberStatus.ACTIVE })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  // Login bo'lgan member O'Z profilini yangilaydi (input controller'da whitelist qilingan). Qidiruv: o'z _id si va ACTIVE status —
  // bloklangan/o'chirilgan member (eski token bilan) hech narsa o'zgartira olmaydi -> 404. Nick/telefon boshqa member'da band bo'lsa
  // (unique index, E11000) -> 400 USED_NICK_PHONE. Rasm almashtirilgan bo'lsa eski fayl o'chiriladi. Yangilangan versiyani qaytaradi.
  public async updateMember(
    member: Member,
    input: MemberUpdateInput,
  ): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    let before;
    try {
      // new: false -> yangilashdan OLDINGI hujjat qaytadi (eski rasm yo'lini aniq bilish uchun, alohida o'qishsiz).
      before = await this.memberModel
        .findOneAndUpdate(
          { _id: memberId, memberStatus: MemberStatus.ACTIVE },
          { $set: input },
          { new: false, runValidators: true },
        )
        .lean<Member>()
        .exec();
    } catch (err: any) {
      if (err?.code === 11000)
        throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
      if (err instanceof mongoose.Error.ValidationError)
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      throw err;
    }
    if (!before) throw new Errors(HttpCode.NOT_FOUND, Message.MEMBER_NOT_FOUND);

    // Yangilash muvaffaqiyatli bo'ldi -> yangi rasm kelgan bo'lsa eskisi o'chiriladi (faqat uploads/ ichidagi fayl).
    removeReplacedUpload(before.memberImage, input.memberImage);

    const result = await this.memberModel.findById(memberId).lean<Member>().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.MEMBER_NOT_FOUND);
    return result;
  }

  // Kamida 1 ballga ega ACTIVE userlarni ball bo'yicha kamayish tartibida saralab, eng yaxshi 4 tasini qaytaradi.
  public async getTopUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({
        memberStatus: MemberStatus.ACTIVE,
        memberPoints: { $gte: 1 },
      })
      .sort({ memberPoints: -1 })
      .limit(4)
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member[];
  }

  // OrderService chaqiradi: ACTIVE USER ning memberPoints ini $inc bilan `point` ga oshiradi.
  public async addUserPoint(member: Member, point: number): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);

    const result = await this.memberModel
      .findOneAndUpdate(
        {
          _id: memberId,
          memberType: MemberType.USER,
          memberStatus: MemberStatus.ACTIVE,
        },
        { $inc: { memberPoints: point } },
        { new: true },
      )
      .exec();
    return result as unknown as Member;
  }

  /**SSR*/

  // Admin (SHOP) signup: tizimda faqat bitta SHOP bo'ladi — bor bo'lsa 400 SHOP_ALREADY_EXISTS. Oldindan tekshiruv tushunarli xabar
  // uchun; kafolat esa partial unique index'da (bir vaqtdagi ikki signup -> E11000 -> SHOP_ALREADY_EXISTS). Parol bcrypt bilan hash qilinadi.
  // Nick/telefon band bo'lsa (unique index, E11000) 400 USED_NICK_PHONE, majburiy maydon yetishmasa 400 BAD_REQUEST.
  // memberType controller'da SHOP qilib qo'yilgan (body'dan olinmaydi).
  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .exists({ memberType: MemberType.SHOP })
      .exec();
    if (exist)
      throw new Errors(HttpCode.BAD_REQUEST, Message.SHOP_ALREADY_EXISTS);

    if (typeof input.memberPassword !== "string" || !input.memberPassword)
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

    try {
      const result = await this.memberModel.create(input);
      return toPublicMember(result);
    } catch (err: any) {
      console.log("Error, model processSignup:", err?.message);
      // E11000: memberType index'i (ikkinchi SHOP, poyga holati) yoki nick/telefon index'i.
      if (err?.code === 11000 && err?.keyPattern?.memberType)
        throw new Errors(HttpCode.BAD_REQUEST, Message.SHOP_ALREADY_EXISTS);
      if (err?.code === 11000)
        throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
      if (err instanceof mongoose.Error.ValidationError)
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }
  }


  // Admin login (faqat SHOP). Member topilmasa yoki SHOP bo'lmasa — bir xil NO_MEMBER_NICK: nick mavjudligi ham,
  // "admin emas"ligi ham oshkor qilinmaydi. BLOCK / DELETE -> BLOCKED_USER. Parol shu tekshiruvlardan keyin bcrypt bilan solishtiriladi.
  // nick/parol satr bo'lmasa (masalan {"$ne": null} obyekti) ham NO_MEMBER_NICK / WRONG_PASSWORD — query injection'ga yo'l yo'q.
  public async processLogin(input: LoginInput): Promise<Member> {
    if (typeof input?.memberNick !== "string")
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    const member = await this.memberModel
      .findOne(
        { memberNick: input.memberNick },
        { memberNick: 1, memberType: 1, memberStatus: 1 },
      )
      .select("+memberPassword")
      .exec();

    if (!member || member.memberType !== MemberType.SHOP)
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    if (member.memberStatus !== MemberStatus.ACTIVE)
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);

    const isMatch =
      typeof input.memberPassword === "string" &&
      (await bcrypt.compare(input.memberPassword, member.memberPassword!));
    if (!isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    }

    return await this.memberModel.findById(member._id).lean<Member>().exec();
  }

  // Admin panel uchun barcha USER turidagi memberlar ro'yxati (yangisi tepada).
  public async getUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({ memberType: MemberType.USER })
      .sort({ createdAt: -1 })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return result as unknown as Member[];
  }

  // Admin tanlagan userning FAQAT memberStatus ini o'zgartiradi (ACTIVE / BLOCK, controller'da tekshirilgan).
  // Noto'g'ri yoki topilmagan id -> 404, SHOP turidagi member -> 403. Update shartida ham memberType USER
  // turadi, shuning uchun SHOP hujjati hech qachon o'zgarmaydi.
  public async updateChosenUser(input: AdminMemberUpdateInput): Promise<Member> {
    if (typeof input._id !== "string" || !mongoose.isValidObjectId(input._id))
      throw new Errors(HttpCode.NOT_FOUND, Message.MEMBER_NOT_FOUND);
    const memberId = shapeIntoMongooseObjectId(input._id);

    const member = await this.memberModel
      .findById(memberId)
      .select("memberType")
      .lean()
      .exec();
    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.MEMBER_NOT_FOUND);
    if (member.memberType !== MemberType.USER)
      throw new Errors(HttpCode.FORBIDDEN, Message.SHOP_MEMBER_PROTECTED);

    const result = await this.memberModel
      .findOneAndUpdate(
        { _id: memberId, memberType: MemberType.USER },
        { $set: { memberStatus: input.memberStatus } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.MEMBER_NOT_FOUND);

    return result.toObject() as Member;
  }
}

// create() saqlangan hujjatni barcha maydonlari bilan qaytaradi (select: false bu yerda ishlamaydi) —
// shuning uchun javob va session'ga berishdan oldin memberPassword maydoni butunlay olib tashlanadi.
function toPublicMember(doc: any): Member {
  const { memberPassword, ...member } = doc.toObject();
  return member as Member;
}

export default MemberService;
