// PET CONTROLLER (SPA / React): HTTP qatlami. Vazifasi: req dan ma'lumotni olish -> WHITELIST qilish -> service'ga berish -> JSON qaytarish.
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
// Barcha route'lar verifyAuth orqali o'tadi, shuning uchun req.member doim mavjud.
import { Response } from "express";
import { T } from "../libs/types/common";
import PetService from "../models/Pet.service";
import { ExtendedRequest } from "../libs/types/member";
import { PetInput, PetUpdateInput, Vaccination } from "../libs/types/pet";
import Errors, { HttpCode } from "../libs/Errors";
import { removeUploadedFiles } from "../libs/utils/removeUploadedFiles";

const petService = new PetService();
// Barcha handler'lar shu objectga metod sifatida qo'shiladi va router'da petController.xxx ko'rinishida ishlatiladi.
const petController: T = {};

// Clientdan ruxsat etilgan maydonlar ro'yxati. req.body dagi boshqa hamma narsa
// (ownerId, petStatus, petCareNotes, petVaccinations ...) e'tiborsiz qoldiriladi.
const PET_INPUT_FIELDS = [
  "petName",
  "petSpecies",
  "petBreed",
  "petSize",
  "petGender",
  "petNeutered",
  "petBirthDate",
  "petWeightKg",
  "petAllergies",
];
const PET_UPDATE_FIELDS = [
  "petName",
  "petBreed",
  "petSize",
  "petGender",
  "petNeutered",
  "petBirthDate",
  "petWeightKg",
  "petAllergies",
];

// body dan faqat `fields` ro'yxatidagi (undefined bo'lmagan) maydonlarni yangi objectga ko'chiradi.
const pickFields = (body: T, fields: string[]): T => {
  const result: T = {};
  if (!body) return result;
  for (const field of fields) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  return result;
};

// POST /pet/create -> whitelist qilingan body + (bo'lsa) rasm yo'li bilan yangi pet yaratadi.
// ownerId service'da req.member._id dan qo'yiladi. 201 bilan yaratilgan pet'ni qaytaradi.
petController.createPet = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("createPet");
    const input = pickFields(req.body, PET_INPUT_FIELDS) as PetInput;
    if (req.file) input.petImage = req.file.path.replace(/\\/, "/");

    const result = await petService.createPet(req.member, input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error createPet ", err);
    removeUploadedFiles(req); // so'rov bajarilmadi -> yuklangan rasm(lar) o'chiriladi
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /pet/my -> login bo'lgan member'ning ACTIVE pet'lari ro'yxati (yangisi oldin).
petController.getMyPets = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getMyPets");
    const result = await petService.getMyPets(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getMyPets ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /pet/:id -> bitta pet. Boshqa member'niki, DELETE bo'lgan yoki noto'g'ri id bo'lsa 404.
petController.getPet = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getPet");
    const result = await petService.getPet(req.member, req.params.id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getPet ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /pet/update -> body: { _id, ...o'zgaradigan maydonlar }. Faqat PetUpdateInput maydonlari olinadi,
// petCareNotes / petVaccinations / ownerId / petStatus kelsa ham tashlab yuboriladi. Rasm bo'lsa petImage yangilanadi.
// petGender: null -> jinsi tozalanadi (service $unset qiladi); enum'da bo'lmagan boshqa qiymat -> 400.
petController.updatePet = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("updatePet");
    const input = pickFields(req.body, PET_UPDATE_FIELDS) as PetUpdateInput;
    input._id = req.body?._id;
    if (req.file) input.petImage = req.file.path.replace(/\\/, "/");

    const result = await petService.updatePet(req.member, input);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error updatePet ", err);
    removeUploadedFiles(req); // so'rov bajarilmadi -> yuklangan rasm(lar) o'chiriladi
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /pet/delete -> body: { petId }. Soft delete: petStatus = DELETE.
petController.removePet = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("removePet");
    const result = await petService.removePet(req.member, req.body?.petId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error removePet ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /pet/vaccination/add -> body: { petId, vaccineName, vaccinatedAt, nextDueAt? }.
// Faqat shu 3 ta emlash maydoni olinadi; sana tekshiruvlari service'da (xato bo'lsa 400).
petController.addVaccination = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("addVaccination");
    const body = req.body ?? {};
    const input: Vaccination = {
      vaccineName: body.vaccineName,
      vaccinatedAt: body.vaccinatedAt,
      nextDueAt: body.nextDueAt,
    };

    const result = await petService.addVaccination(
      req.member,
      body.petId,
      input,
    );
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error addVaccination ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default petController;
