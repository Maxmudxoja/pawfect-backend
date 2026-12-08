// SERVICE CONTROLLER (SPA / React): xizmatlar uchun HTTP qatlami. Login kerak emas (ochiq ma'lumot).
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { Request, Response } from "express";
import { ObjectId } from "mongoose";
import { T } from "../libs/types/common";
import ServiceService from "../models/Service.service";
import { ServiceInquiry } from "../libs/types/service";
import { ServiceCategory } from "../libs/enums/service_enum";
import { ExtendedRequest } from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";

const serviceService = new ServiceService();
// Barcha handler'lar shu objectga metod sifatida qo'shiladi va router'da serviceController.xxx ko'rinishida ishlatiladi.
const serviceController: T = {};

// GET /service/all -> ixtiyoriy ?serviceCategory=GROOMING|BATH|CARE bo'yicha ACTIVE xizmatlar.
// Noma'lum kategoriya kelsa 400 INVALID_SERVICE_CATEGORY.
serviceController.getServices = async (req: Request, res: Response) => {
  try {
    console.log("getServices");
    const { serviceCategory } = req.query;
    const inquiry: ServiceInquiry = {};

    if (serviceCategory !== undefined) {
      const category = String(serviceCategory);
      if (!Object.values(ServiceCategory).includes(category as ServiceCategory))
        throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_SERVICE_CATEGORY);
      inquiry.serviceCategory = category as ServiceCategory;
    }

    const result = await serviceService.getServices(inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getServices ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /service/:id -> bitta xizmat. retrieveAuth qo'ygan req.member bo'lsa uning _id si view yozish uchun beriladi, bo'lmasa null.
serviceController.getService = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getService");
    const memberId: ObjectId | null = req.member?._id ?? null;
    const result = await serviceService.getService(memberId, req.params.id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getService ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default serviceController;
