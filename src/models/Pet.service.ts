// PET SERVICE: hayvon kartasi bilan bog'liq barcha business logic va bazaga murojaatlar.
// Oqim: router -> controller (req/res + whitelist) -> SERVICE (logika + baza) -> schema/model (MongoDB).
// Asosiy qoida: har bir so'rov { ownerId: member._id } sharti bilan qidiriladi,
// shuning uchun user faqat o'z pet'ini ko'radi/o'zgartiradi, boshqaniki bo'lsa 404 qaytadi.
import mongoose from "mongoose";
import PetModel from "../schema/Pet_model";
import BookingModel from "../schema/Booking_model";
import { ACTIVE_BOOKING_STATUSES } from "../libs/enums/booking_enum";
import { Member } from "../libs/types/member";
import {
  Pet,
  PetInput,
  PetUpdateInput,
  Vaccination,
} from "../libs/types/pet";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { PetStatus } from "../libs/enums/pet_enum";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { removeReplacedUpload } from "../libs/utils/removeUploadedFiles";
import { T } from "../libs/types/common";

// Egasi null yuborib tozalay oladigan (ixtiyoriy) maydonlar.
const CLEARABLE_PET_FIELDS = ["petGender"];

// Controller'lar `new PetService()` qilib shu class metodlarini chaqiradi.
class PetService {
  private readonly petModel;
  private readonly bookingModel;

  constructor() {
    // Pet modeli class ichida saqlanadi, barcha metodlar this.petModel orqali bazaga murojaat qiladi.
    this.petModel = PetModel;
    // Bron modeli faqat o'qish uchun: o'chirishdan oldin pet'ning oldindagi bronlari tekshiriladi.
    this.bookingModel = BookingModel;
  }

  /**SPA*/

  // Yangi pet yaratadi. ownerId doim token'dagi member'dan olinadi (body'dan emas).
  // Majburiy maydon yetishmasa yoki enum noto'g'ri bo'lsa (mongoose validation) 400 CREATED_FAILED.
  public async createPet(member: Member, input: PetInput): Promise<Pet> {
    const ownerId = shapeIntoMongooseObjectId(member._id);

    try {
      const result = await this.petModel.create({ ...input, ownerId: ownerId });
      return result.toJSON() as unknown as Pet;
    } catch (err) {
      console.error("Error, model createPet: ", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }
  }

  // Shu member'ning faqat ACTIVE pet'lari, createdAt bo'yicha yangisi oldin.
  public async getMyPets(member: Member): Promise<Pet[]> {
    const ownerId = shapeIntoMongooseObjectId(member._id);

    return await this.petModel
      .find({ ownerId: ownerId, petStatus: PetStatus.ACTIVE })
      .sort({ createdAt: -1 })
      .lean<Pet[]>()
      .exec();
  }

  // Bitta pet. Faqat egasi ko'radi: boshqaniki, DELETE bo'lgan yoki noto'g'ri id bo'lsa 404 PET_NOT_FOUND.
  public async getPet(member: Member, petId: string): Promise<Pet> {
    const ownerId = shapeIntoMongooseObjectId(member._id);
    const id = this.shapePetId(petId);

    const result = await this.petModel
      .findOne({ _id: id, ownerId: ownerId, petStatus: PetStatus.ACTIVE })
      .lean<Pet>()
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);
    return result;
  }

  // Egasi o'z pet'ini yangilaydi. input controller'da whitelist qilingan (petCareNotes, petVaccinations, ownerId, petStatus YO'Q).
  // petGender: null -> maydon o'chiriladi ($unset).
  // runValidators: true -> yangilashda ham enum/min tekshiriladi. Noto'g'ri qiymat bo'lsa 400, pet topilmasa 404.
  // Rasm almashtirilgan bo'lsa, yangilash muvaffaqiyatli bo'lgandan keyin eski fayl o'chiriladi.
  public async updatePet(member: Member, input: PetUpdateInput): Promise<Pet> {
    const ownerId = shapeIntoMongooseObjectId(member._id);
    const id = this.shapePetId(input._id);
    const { _id, ...updateData } = input;

    // Tozalanadigan maydonlar: null kelsa $unset (masalan petGender: null -> jinsi ko'rsatilmagan).
    // Boshqa noto'g'ri qiymatlar (enum'da yo'q) $set ga tushadi va runValidators ularni 400 bilan rad etadi.
    const update: T = { $set: {} };
    for (const [key, value] of Object.entries(updateData)) {
      if (value === null && CLEARABLE_PET_FIELDS.includes(key)) {
        update.$unset = { ...(update.$unset ?? {}), [key]: "" };
      } else update.$set[key] = value;
    }

    let before;
    try {
      // new: false -> yangilashdan OLDINGI hujjat qaytadi (eski rasm yo'lini aniq bilish uchun).
      before = await this.petModel
        .findOneAndUpdate(
          { _id: id, ownerId: ownerId, petStatus: PetStatus.ACTIVE },
          update,
          { new: false, runValidators: true },
        )
        .lean<Pet>()
        .exec();
    } catch (err) {
      console.error("Error, model updatePet: ", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }
    if (!before) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);

    // Yangilash muvaffaqiyatli bo'ldi -> yangi rasm kelgan bo'lsa eskisi o'chiriladi (faqat uploads/ ichidagi fayl).
    removeReplacedUpload(before.petImage, updateData.petImage);

    const result = await this.petModel.findById(id).lean<Pet>().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);
    return result;
  }

  // Soft delete: bazadan o'chirilmaydi, petStatus = DELETE qilinadi (bron tarixi saqlanib qolishi uchun).
  // Faqat egasining ACTIVE pet'i; aks holda 404.
  // Pet'ning hali tugamagan (endAt > hozir) aktiv bronlari (ACTIVE_BOOKING_STATUSES: BOOKED, CHECKED_IN) bo'lsa 409 —
  // avval ularni bekor qilish kerak. O'tib ketgan yoki yakunlangan (DONE, CANCELLED, NO_SHOW) bronlar to'sqinlik qilmaydi.
  public async removePet(member: Member, petId: string): Promise<Pet> {
    const ownerId = shapeIntoMongooseObjectId(member._id);
    const id = this.shapePetId(petId);

    // Avval egalik tekshiriladi: boshqaning pet'i haqida (bronlari bormi) hech narsa oshkor qilinmaydi -> 404.
    const pet = await this.petModel
      .exists({ _id: id, ownerId: ownerId, petStatus: PetStatus.ACTIVE })
      .exec();
    if (!pet) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);

    const upcoming = await this.bookingModel
      .exists({
        petId: id,
        bookingStatus: { $in: ACTIVE_BOOKING_STATUSES },
        endAt: { $gt: new Date() },
      })
      .exec();
    if (upcoming)
      throw new Errors(HttpCode.CONFLICT, Message.PET_HAS_UPCOMING_BOOKINGS);

    const result = await this.petModel
      .findOneAndUpdate(
        { _id: id, ownerId: ownerId, petStatus: PetStatus.ACTIVE },
        { $set: { petStatus: PetStatus.DELETE } },
        { new: true },
      )
      .lean<Pet>()
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);
    return result;
  }

  // Emlash yozuvini $push bilan petVaccinations massiviga qo'shadi.
  // Tekshiruvlar: vaccineName bo'sh bo'lmasin, sanalar to'g'ri bo'lsin,
  // vaccinatedAt kelajakda bo'lmasin, nextDueAt berilsa vaccinatedAt dan keyin bo'lsin. Aks holda 400.
  public async addVaccination(
    member: Member,
    petId: string,
    input: Vaccination,
  ): Promise<Pet> {
    const ownerId = shapeIntoMongooseObjectId(member._id);
    const id = this.shapePetId(petId);

    const vaccineName =
      typeof input.vaccineName === "string" ? input.vaccineName.trim() : "";
    if (!vaccineName)
      throw new Errors(HttpCode.BAD_REQUEST, Message.VACCINE_NAME_REQUIRED);

    const vaccinatedAt = this.parseDate(input.vaccinatedAt);
    if (vaccinatedAt.getTime() > Date.now())
      throw new Errors(HttpCode.BAD_REQUEST, Message.FUTURE_VACCINATION_DATE);

    const vaccination: Vaccination = { vaccineName, vaccinatedAt };
    if (input.nextDueAt !== undefined && input.nextDueAt !== null) {
      const nextDueAt = this.parseDate(input.nextDueAt);
      if (nextDueAt.getTime() <= vaccinatedAt.getTime())
        throw new Errors(
          HttpCode.BAD_REQUEST,
          Message.NEXT_DUE_BEFORE_VACCINATED,
        );
      vaccination.nextDueAt = nextDueAt;
    }

    const result = await this.petModel
      .findOneAndUpdate(
        { _id: id, ownerId: ownerId, petStatus: PetStatus.ACTIVE },
        { $push: { petVaccinations: vaccination } },
        { new: true },
      )
      .lean<Pet>()
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);
    return result;
  }

  /** Yordamchi funksiyalar */

  // Pet id ni ObjectId ga o'giradi. Noto'g'ri formatdagi id bo'lsa 500 emas, 404 PET_NOT_FOUND qaytaradi.
  private shapePetId(petId: any) {
    if (typeof petId !== "string" || !mongoose.isValidObjectId(petId))
      throw new Errors(HttpCode.NOT_FOUND, Message.PET_NOT_FOUND);
    return shapeIntoMongooseObjectId(petId);
  }

  // Clientdan kelgan qiymatni (string/Date) Date ga o'giradi. Bo'sh yoki noto'g'ri sana bo'lsa 400 INVALID_DATE.
  private parseDate(value: any): Date {
    if (value === undefined || value === null || value === "")
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_DATE);
    const date = new Date(value);
    if (isNaN(date.getTime()))
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_DATE);
    return date;
  }
}

export default PetService;
