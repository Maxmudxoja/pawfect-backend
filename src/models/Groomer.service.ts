// GROOMER SERVICE: do'kondagi 미용사 (groomer)lar bilan bog'liq business logic.
// Oqim: router -> controller -> SERVICE (logika + baza) -> schema/model (MongoDB).
import GroomerModel from "../schema/Groomer_model";
import { Groomer } from "../libs/types/service";
import { GroomerStatus } from "../libs/enums/service_enum";
import { weekdayOf } from "../libs/utils/kst";

// Controller'lar `new GroomerService()` qilib shu class metodlarini chaqiradi.
class GroomerService {
  private readonly groomerModel;

  constructor() {
    // Groomer modeli class ichida saqlanadi, barcha metodlar this.groomerModel orqali bazaga murojaat qiladi.
    this.groomerModel = GroomerModel;
  }

  /**SPA*/

  // Faqat ACTIVE groomerlar ro'yxati (ish jadvali bilan: workDays, workStart, workEnd).
  // INACTIVE (ta'tildagi / ketgan) groomerlar clientga ko'rsatilmaydi.
  public async getGroomers(): Promise<Groomer[]> {
    return await this.groomerModel
      .find({ groomerStatus: GroomerStatus.ACTIVE })
      .sort({ createdAt: 1 })
      .lean<Groomer[]>()
      .exec();
  }

  /**SSR*/

  // Admin dashboard: berilgan sanada (KST hafta kuni bo'yicha) ishlaydigan ACTIVE groomerlar.
  public async getWorkingGroomers(date: string): Promise<Groomer[]> {
    return await this.groomerModel
      .find({ groomerStatus: GroomerStatus.ACTIVE, workDays: weekdayOf(date) })
      .sort({ workStart: 1, createdAt: 1 })
      .lean<Groomer[]>()
      .exec();
  }
}

export default GroomerService;
