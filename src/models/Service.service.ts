// SERVICE SERVICE: do'kon xizmatlari (grooming, cho'miltirish, tirnoq) bilan bog'liq business logic.
// Oqim: router -> controller -> SERVICE (logika + baza) -> schema/model (MongoDB).
// Ichida ViewService ishlatiladi: login bo'lgan user xizmatni birinchi marta ochganda View yoziladi.
import mongoose, { ObjectId } from "mongoose";
import ServiceModel from "../schema/Service_model";
import { Service, ServiceInquiry } from "../libs/types/service";
import { ServiceStatus } from "../libs/enums/service_enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { T } from "../libs/types/common";
import ViewService from "./View.service";
import { ViewInput } from "../libs/types/view";
import { ViewGroup } from "../libs/enums/view_enum";

// Controller'lar `new ServiceService()` qilib shu class metodlarini chaqiradi.
class ServiceService {
  private readonly serviceModel;

  public viewService;

  constructor() {
    // Service modeli class ichida saqlanadi, barcha metodlar this.serviceModel orqali bazaga murojaat qiladi.
    this.serviceModel = ServiceModel;
    this.viewService = new ViewService();
  }

  /**SPA*/

  // Faqat ACTIVE xizmatlar ro'yxati. serviceCategory berilsa shu kategoriya bo'yicha filtr.
  // createdAt bo'yicha o'sish tartibida (do'kon qo'shgan tartibda, menyu kabi).
  public async getServices(inquiry: ServiceInquiry): Promise<Service[]> {
    const match: T = { serviceStatus: ServiceStatus.ACTIVE };
    if (inquiry.serviceCategory) match.serviceCategory = inquiry.serviceCategory;

    return await this.serviceModel
      .find(match)
      .sort({ createdAt: 1 })
      .lean<Service[]>()
      .exec();
  }

  // Bitta ACTIVE xizmat. Noto'g'ri id yoki ACTIVE bo'lmasa 404 SERVICE_NOT_FOUND.
  // memberId bo'lsa (retrieveAuth orqali login bo'lgan user): bu xizmatni oldin ko'rmagan bo'lsa
  // View yoziladi (viewGroup: SERVICE). Ko'rgan bo'lsa hech narsa qilinmaydi.
  public async getService(
    memberId: ObjectId | null,
    id: string,
  ): Promise<Service> {
    const serviceId = this.shapeServiceId(id);

    const result = await this.serviceModel
      .findOne({ _id: serviceId, serviceStatus: ServiceStatus.ACTIVE })
      .lean<Service>()
      .exec();
    if (!result)
      throw new Errors(HttpCode.NOT_FOUND, Message.SERVICE_NOT_FOUND);

    if (memberId) {
      const input: ViewInput = {
        memberId: shapeIntoMongooseObjectId(memberId),
        viewRefId: serviceId,
        viewGroup: ViewGroup.SERVICE,
      };
      const existView = await this.viewService.checkViewExistence(input);
      if (!existView) await this.viewService.insertMemberView(input);
    }

    return result;
  }

  /** Yordamchi funksiyalar */

  // Service id ni ObjectId ga o'giradi. Noto'g'ri formatdagi id bo'lsa 500 emas, 404 SERVICE_NOT_FOUND.
  private shapeServiceId(serviceId: any) {
    if (typeof serviceId !== "string" || !mongoose.isValidObjectId(serviceId))
      throw new Errors(HttpCode.NOT_FOUND, Message.SERVICE_NOT_FOUND);
    return shapeIntoMongooseObjectId(serviceId);
  }
}

export default ServiceService;
