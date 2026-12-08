// BOOKING SERVICE: grooming bron qilish — loyihaning eng muhim qismi.
// Oqim: router -> controller (whitelist) -> SERVICE (logika + baza) -> schema/model (MongoDB).
// Asosiy qoidalar:
// - Hamma vaqt Koreya vaqti (KST, +09:00) bo'yicha hisoblanadi (src/libs/utils/kst.ts).
// - Narx, davomiylik, endAt clientdan olinmaydi: server Service va Pet'dan hisoblaydi.
// - Bir vaqtni ikki kishi bron qilmasligi bookingSlots dagi { groomerId, slotStart } UNIQUE index bilan kafolatlanadi.
import mongoose from "mongoose";
import BookingModel from "../schema/Booking_model";
import BookingSlotModel from "../schema/BookingSlot_model";
import ServiceModel from "../schema/Service_model";
import GroomerModel from "../schema/Groomer_model";
import PetService from "./Pet.service";
import { Member } from "../libs/types/member";
import { AvailabilityInquiry, AvailableSlot } from "../libs/types/booking";
import { Groomer, Service } from "../libs/types/service";
import { T } from "../libs/types/common";
import {
  BOOKING_LEAD_MINUTES,
  BOOKING_MAX_DAYS,
  SLOT_MINUTES,
} from "../libs/enums/booking_enum";
import { GroomerStatus, ServiceStatus } from "../libs/enums/service_enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";
import {
  DAY_MS,
  MINUTE_MS,
  addDays,
  formatKst,
  hhmmToMinutes,
  isValidDateString,
  kstDate,
  todayKst,
  weekdayOf,
} from "../libs/utils/kst";

// Controller'lar `new BookingService()` qilib shu class metodlarini chaqiradi.
class BookingService {
  private readonly bookingModel;
  private readonly bookingSlotModel;
  private readonly serviceModel;
  private readonly groomerModel;
  private readonly petService;

  constructor() {
    this.bookingModel = BookingModel;
    this.bookingSlotModel = BookingSlotModel;
    this.serviceModel = ServiceModel;
    this.groomerModel = GroomerModel;
    // Pet egasini tekshirish uchun PetService.getPet qayta ishlatiladi (boshqaniki / DELETE / noto'g'ri id -> 404).
    this.petService = new PetService();
  }

  /**SPA*/

  // Bo'sh vaqtlar: "shu xizmat, shu pet uchun, shu kuni qaysi groomer qaysi soatda bo'sh?"
  // Bazaga so'rovlar soni doim 4 ta (pet, service, groomers, slots) — groomerlar soniga bog'liq emas.
  public async getAvailability(
    member: Member,
    inquiry: AvailabilityInquiry,
  ): Promise<AvailableSlot[]> {
    // 1) Sana: format va bron oynasi (bugun .. bugun + BOOKING_MAX_DAYS).
    const date = inquiry.date;
    if (!isValidDateString(date))
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_DATE);
    this.checkBookingWindow(date);

    // 2) Pet (faqat egasining ACTIVE pet'i) va ACTIVE xizmat. Davomiylik pet o'lchamidan.
    const pet = await this.petService.getPet(member, inquiry.petId);
    const service = await this.findActiveService(inquiry.serviceId);
    const durationMin = service.servicePricing[pet.petSize].durationMin;

    // 3) ACTIVE groomerlar (groomerId berilsa faqat o'sha), shu hafta kuni ishlaydiganlari.
    const groomerMatch: T = { groomerStatus: GroomerStatus.ACTIVE };
    if (inquiry.groomerId !== undefined)
      groomerMatch._id = this.shapeId(
        inquiry.groomerId,
        Message.GROOMER_NOT_FOUND,
      );
    const groomers = await this.groomerModel
      .find(groomerMatch)
      .lean<Groomer[]>()
      .exec();
    if (inquiry.groomerId !== undefined && groomers.length === 0)
      throw new Errors(HttpCode.NOT_FOUND, Message.GROOMER_NOT_FOUND);

    const weekday = weekdayOf(date);
    const workingGroomers = groomers.filter((groomer) =>
      groomer.workDays.includes(weekday),
    );
    if (workingGroomers.length === 0) return [];

    // 4) Shu kunning barcha band slotlari BITTA so'rov bilan -> Set("groomerId|vaqt_ms").
    const dayStart = kstDate(date, 0);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const takenSlots = await this.bookingSlotModel
      .find(
        {
          groomerId: { $in: workingGroomers.map((groomer) => groomer._id) },
          slotStart: { $gte: dayStart, $lt: dayEnd },
        },
        { groomerId: 1, slotStart: 1 },
      )
      .lean()
      .exec();
    const taken = new Set(
      takenSlots.map(
        (slot: T) => `${slot.groomerId}|${new Date(slot.slotStart).getTime()}`,
      ),
    );

    // 5) Har groomer uchun workStart .. (workEnd - durationMin) oralig'ida har 30 daqiqada nomzod vaqt.
    // Hozirdan BOOKING_LEAD_MINUTES dan oldingi vaqtlar va birorta sloti band bo'lgan nomzodlar tashlab yuboriladi.
    const earliest = Date.now() + BOOKING_LEAD_MINUTES * MINUTE_MS;
    const result: AvailableSlot[] = [];

    for (const groomer of workingGroomers) {
      const workStart = hhmmToMinutes(groomer.workStart);
      const workEnd = hhmmToMinutes(groomer.workEnd);

      for (
        let minutes = workStart;
        minutes + durationMin <= workEnd;
        minutes += SLOT_MINUTES
      ) {
        const startAt = kstDate(date, minutes);
        if (startAt.getTime() < earliest) continue;

        const isTaken = this.getSlotStarts(startAt, durationMin).some(
          (slotStart) => taken.has(`${groomer._id}|${slotStart.getTime()}`),
        );
        if (isTaken) continue;

        result.push({
          groomerId: String(groomer._id),
          groomerName: groomer.groomerName,
          startAt: formatKst(startAt),
          endAt: formatKst(new Date(startAt.getTime() + durationMin * MINUTE_MS)),
        });
      }
    }

    // 6) Vaqt bo'yicha saralash (bir xil formatdagi KST string, shuning uchun string solishtirish to'g'ri),
    // vaqt bir xil bo'lsa groomer nomi bo'yicha.
    return result.sort(
      (a, b) =>
        a.startAt.localeCompare(b.startAt) ||
        a.groomerName.localeCompare(b.groomerName),
    );
  }

  /** Yordamchi funksiyalar */

  // Bron oynasi: KST sana bugundan oldin yoki bugun + BOOKING_MAX_DAYS dan keyin bo'lsa 400.
  private checkBookingWindow(date: string): void {
    const today = todayKst();
    if (date < today || date > addDays(today, BOOKING_MAX_DAYS))
      throw new Errors(HttpCode.BAD_REQUEST, Message.BOOKING_DATE_OUT_OF_RANGE);
  }

  // Bron egallaydigan 30 daqiqalik slotlarning boshlanish vaqtlari (10:00-11:30 -> 10:00, 10:30, 11:00).
  private getSlotStarts(startAt: Date, durationMin: number): Date[] {
    const slots: Date[] = [];
    for (let offset = 0; offset < durationMin; offset += SLOT_MINUTES) {
      slots.push(new Date(startAt.getTime() + offset * MINUTE_MS));
    }
    return slots;
  }

  // ACTIVE xizmat. Noto'g'ri id yoki ACTIVE bo'lmasa 404 SERVICE_NOT_FOUND.
  private async findActiveService(serviceId: any): Promise<Service> {
    const id = this.shapeId(serviceId, Message.SERVICE_NOT_FOUND);
    const service = await this.serviceModel
      .findOne({ _id: id, serviceStatus: ServiceStatus.ACTIVE })
      .lean<Service>()
      .exec();
    if (!service)
      throw new Errors(HttpCode.NOT_FOUND, Message.SERVICE_NOT_FOUND);
    return service;
  }

  // Id ni ObjectId ga o'giradi. Noto'g'ri formatdagi id bo'lsa 500 emas, berilgan xabar bilan 404.
  private shapeId(id: any, notFoundMessage: Message) {
    if (typeof id !== "string" || !mongoose.isValidObjectId(id))
      throw new Errors(HttpCode.NOT_FOUND, notFoundMessage);
    return shapeIntoMongooseObjectId(id);
  }
}

export default BookingService;
