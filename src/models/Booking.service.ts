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
import PetModel from "../schema/Pet_model";
import PetService from "./Pet.service";
import MemberService from "./Member.service";
import { Member } from "../libs/types/member";
import {
  AvailabilityInquiry,
  AvailableSlot,
  Booking,
  BookingInput,
  BookingInquiry,
  BookingStatusInput,
  DashboardSummary,
  DaySchedule,
  NextBooking,
  ScheduleCard,
  ScheduleGroomer,
  ScheduleStats,
} from "../libs/types/booking";
import { Groomer, Service } from "../libs/types/service";
import { T } from "../libs/types/common";
import {
  ACTIVE_BOOKING_STATUSES,
  BOOKING_SCOPE_STATUSES,
  BOOKING_TRANSITIONS,
  CANCEL_LIMIT_MINUTES,
  GROOMER_NOTE_MAX_LENGTH,
  NO_SHOW_AFTER_MINUTES,
  BOOKING_LEAD_MINUTES,
  BOOKING_MAX_DAYS,
  BookingStatus,
  MEMBER_REQUEST_MAX_LENGTH,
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
  minutesToHhmm,
  toKstParts,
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
  private readonly petModel;
  private readonly memberService;

  constructor() {
    this.bookingModel = BookingModel;
    this.bookingSlotModel = BookingSlotModel;
    this.serviceModel = ServiceModel;
    this.groomerModel = GroomerModel;
    // Pet egasini tekshirish uchun PetService.getPet qayta ishlatiladi (boshqaniki / DELETE / noto'g'ri id -> 404).
    this.petService = new PetService();
    // Admin DONE qilganda: pet.petCareNotes yangilanadi va egasiga +1 ball.
    this.petModel = PetModel;
    this.memberService = new MemberService();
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

  // Bron yaratish. Server tekshiradi va hisoblaydi; clientdan faqat petId, serviceId, groomerId, startAt, memberRequest olinadi.
  // Slot band qilish: avval Booking yaratiladi, keyin uning 30 daqiqalik slotlari bookingSlots ga insertMany qilinadi.
  // { groomerId, slotStart } UNIQUE index bir vaqtni faqat bitta bronga beradi. E11000 chiqsa "kompensatsiya":
  // shu bookingId ning kiritilgan slotlari va booking'ning o'zi o'chiriladi -> 409 SLOT_ALREADY_TAKEN.
  public async createBooking(
    member: Member,
    input: BookingInput,
  ): Promise<Booking> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const memberRequest = this.parseMemberRequest(input.memberRequest);

    // 1) Pet (egasi + ACTIVE), ACTIVE xizmat, ACTIVE groomer. Aks holda 404.
    const pet = await this.petService.getPet(member, input.petId);
    const service = await this.findActiveService(input.serviceId);
    const groomerId = this.shapeId(input.groomerId, Message.GROOMER_NOT_FOUND);
    const groomer = await this.groomerModel
      .findOne({ _id: groomerId, groomerStatus: GroomerStatus.ACTIVE })
      .lean<Groomer>()
      .exec();
    if (!groomer)
      throw new Errors(HttpCode.NOT_FOUND, Message.GROOMER_NOT_FOUND);

    // 2) Vaqt: to'g'ri sana, 30 daqiqaga karrali, hozirdan kamida BOOKING_LEAD_MINUTES keyin, bron oynasi ichida.
    // KST siljishi (9 soat) 30 daqiqaga karrali, shuning uchun epoch bo'yicha tekshiruv KST bo'yicha tekshiruv bilan bir xil.
    const startAt = this.parseStartAt(input.startAt);
    if (startAt.getTime() % (SLOT_MINUTES * MINUTE_MS) !== 0)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_BOOKING_TIME);
    if (startAt.getTime() < Date.now() + BOOKING_LEAD_MINUTES * MINUTE_MS)
      throw new Errors(HttpCode.BAD_REQUEST, Message.BOOKING_TOO_SOON);
    const kst = toKstParts(startAt);
    this.checkBookingWindow(kst.date);

    // 3) Narx, davomiylik, o'lcham snapshot'i va endAt — SERVER hisoblaydi.
    const petSizeAtBooking = pet.petSize;
    const { price: bookingPrice, durationMin: bookingDurationMin } =
      service.servicePricing[petSizeAtBooking];
    const endAt = new Date(startAt.getTime() + bookingDurationMin * MINUTE_MS);

    // 4) Groomer shu kuni va shu soatlarda ishlaydimi (bron to'liq ish vaqti ichida bo'lishi kerak).
    const isWorking =
      groomer.workDays.includes(weekdayOf(kst.date)) &&
      kst.minutes >= hhmmToMinutes(groomer.workStart) &&
      kst.minutes + bookingDurationMin <= hhmmToMinutes(groomer.workEnd);
    if (!isWorking)
      throw new Errors(HttpCode.BAD_REQUEST, Message.GROOMER_NOT_WORKING);

    // 5) Shu pet'ning BOOKED yoki CHECKED_IN broni bilan vaqt ustma-ust tushsa 409.
    // Bu oldindan tekshiruv faqat tez va tushunarli xato uchun; asosiy kafolat — bookingSlots dagi { petId, slotStart } UNIQUE index.
    const petOverlap = await this.bookingModel
      .exists({
        petId: pet._id,
        bookingStatus: {
          $in: [BookingStatus.BOOKED, BookingStatus.CHECKED_IN],
        },
        startAt: { $lt: endAt },
        endAt: { $gt: startAt },
      })
      .exec();
    if (petOverlap)
      throw new Errors(HttpCode.CONFLICT, Message.PET_ALREADY_BOOKED);

    // 6) Unique index tayyorligiga ishonch hosil qilish (bir martalik promise, keyingi chaqiruvlar tekin).
    await this.bookingSlotModel.init();

    // 7) Booking yaratiladi.
    let booking;
    try {
      booking = await this.bookingModel.create({
        memberId: memberId,
        petId: pet._id,
        serviceId: service._id,
        groomerId: groomer._id,
        startAt: startAt,
        endAt: endAt,
        petSizeAtBooking: petSizeAtBooking,
        bookingPrice: bookingPrice,
        bookingDurationMin: bookingDurationMin,
        memberRequest: memberRequest,
      });
    } catch (err) {
      console.error("Error, model createBooking: ", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }

    // 8) Slotlar band qilinadi. Xato bo'lsa kompensatsiya: faqat SHU bookingId ning slotlari va booking o'chiriladi
    // (boshqa bronning slotlarida boshqa bookingId bor, ularga tegilmaydi).
    const slots = this.getSlotStarts(startAt, bookingDurationMin).map(
      (slotStart) => ({
        groomerId: groomer._id,
        slotStart: slotStart,
        bookingId: booking._id,
        petId: pet._id,
      }),
    );
    try {
      await this.bookingSlotModel.insertMany(slots);
    } catch (err: any) {
      await this.rollbackBooking(booking._id);
      if (err?.code === 11000) {
        // Qaysi unique index buzildi: { petId, slotStart } -> pet band, { groomerId, slotStart } -> groomer vaqti band.
        if (this.getDuplicateKeyFields(err).includes("petId"))
          throw new Errors(HttpCode.CONFLICT, Message.PET_ALREADY_BOOKED);
        throw new Errors(HttpCode.CONFLICT, Message.SLOT_ALREADY_TAKEN);
      }
      console.error("Error, model createBooking slots: ", err);
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.SOMETHING_WENT_WRONG);
    }

    return booking.toJSON() as unknown as Booking;
  }

  // Shu user'ning bronlari (Burak'dagi getMyOrders kabi aggregation):
  // $match (memberId + ixtiyoriy status) -> $sort startAt -> $skip/$limit -> $lookup petData, serviceData, groomerData.
  // Saralash: BOOKED / CHECKED_IN (kelgusi bronlar) -> startAt: 1 (eng yaqini tepada),
  // DONE / CANCELLED / NO_SHOW va status berilmasa -> startAt: -1 (eng yangisi tepada).
  public async getMyBookings(
    member: Member,
    inquiry: BookingInquiry,
  ): Promise<Booking[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const match: T = { memberId: memberId };
    let direction: 1 | -1 = -1;
    if (inquiry.scope) {
      // scope: statuslar guruhi; faqat "upcoming" eng yaqini tepada, qolganlari eng yangisi tepada.
      match.bookingStatus = { $in: BOOKING_SCOPE_STATUSES[inquiry.scope] };
      direction = inquiry.scope === "upcoming" ? 1 : -1;
    } else if (inquiry.bookingStatus) {
      match.bookingStatus = inquiry.bookingStatus;
      direction = ACTIVE_BOOKING_STATUSES.includes(inquiry.bookingStatus)
        ? 1
        : -1;
    }

    return await this.bookingModel
      .aggregate([
        { $match: match },
        { $sort: { startAt: direction, _id: direction } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        {
          $lookup: {
            from: "pets",
            localField: "petId",
            foreignField: "_id",
            as: "petData",
          },
        },
        {
          $lookup: {
            from: "services",
            localField: "serviceId",
            foreignField: "_id",
            as: "serviceData",
          },
        },
        {
          $lookup: {
            from: "groomers",
            localField: "groomerId",
            foreignField: "_id",
            as: "groomerData",
          },
        },
      ])
      .exec();
  }

  // Egasi o'z bronini bekor qiladi.
  // 1) Faqat o'zining broni (boshqaniki / noto'g'ri id -> 404).
  // 2) BOOKING_TRANSITIONS ga ko'ra joriy holatdan CANCELLED ga o'tish mumkin bo'lishi kerak (aks holda 400).
  // 3) Boshlanishiga CANCEL_LIMIT_MINUTES dan kam qolgan bo'lsa 400.
  // 4) Status shartli (atomik) yangilanadi: shu orada status o'zgargan bo'lsa (masalan admin CHECKED_IN qildi) -> 400.
  // 5) Keyin bronning slotlari o'chiriladi — vaqt yana bo'shaydi. Tartib ataylab shunday:
  //    avval status, keyin slotlar (teskarisida BOOKED bron slotsiz qolib, vaqti ikkinchi marta sotilishi mumkin edi).
  public async cancelBooking(member: Member, bookingId: any): Promise<Booking> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const id = this.shapeId(bookingId, Message.BOOKING_NOT_FOUND);

    const booking = await this.bookingModel
      .findOne({ _id: id, memberId: memberId })
      .lean<Booking>()
      .exec();
    if (!booking)
      throw new Errors(HttpCode.NOT_FOUND, Message.BOOKING_NOT_FOUND);

    if (
      !BOOKING_TRANSITIONS[booking.bookingStatus].includes(
        BookingStatus.CANCELLED,
      )
    )
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);

    const msLeft = new Date(booking.startAt).getTime() - Date.now();
    if (msLeft < CANCEL_LIMIT_MINUTES * MINUTE_MS)
      throw new Errors(HttpCode.BAD_REQUEST, Message.CANCEL_TOO_LATE);

    const result = await this.bookingModel
      .findOneAndUpdate(
        { _id: id, memberId: memberId, bookingStatus: booking.bookingStatus },
        { $set: { bookingStatus: BookingStatus.CANCELLED } },
        { new: true },
      )
      .lean<Booking>()
      .exec();
    if (!result)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);

    await this.bookingSlotModel.deleteMany({ bookingId: id }).exec();
    return result;
  }

  /**SSR*/

  // ADMIN: bitta kunning grooming jadvali (views/schedule.ejs uchun tayyor ko'rinish).
  // 1) Shu kungi (KST) barcha bronlar BITTA aggregation bilan: pets, services, members ($lookup).
  //    members dan faqat memberNick va memberPhone olinadi — parol va boshqa maydonlar javobga tushmaydi.
  // 2) Ustunlar: shu kuni ishlaydigan ACTIVE groomerlar + shu kuni broni bor boshqa groomerlar (bron yashirin qolmasin).
  // 3) Qatorlar: eng erta workStart (yoki bron) dan eng kech workEnd (yoki bron) gacha har 30 daqiqa.
  // 4) Kartochka joyi: rowStart = (boshlanish - jadval boshi) / 30, rowSpan = davomiylik / 30.
  // 5) Statistika: jami, bajarilgan (DONE), kutilayotgan (BOOKED + CHECKED_IN), bekor (CANCELLED + NO_SHOW),
  //    taxminiy daromad — faqat BOOKED / CHECKED_IN / DONE narxlari yig'indisi.
  public async getDaySchedule(date: string): Promise<DaySchedule> {
    const dayStart = kstDate(date, 0);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const weekday = weekdayOf(date);

    const bookings: T[] = await this.bookingModel
      .aggregate([
        { $match: { startAt: { $gte: dayStart, $lt: dayEnd } } },
        { $sort: { startAt: 1, _id: 1 } },
        {
          $lookup: {
            from: "pets",
            localField: "petId",
            foreignField: "_id",
            as: "petData",
          },
        },
        {
          $lookup: {
            from: "services",
            localField: "serviceId",
            foreignField: "_id",
            as: "serviceData",
          },
        },
        {
          $lookup: {
            from: "members",
            localField: "memberId",
            foreignField: "_id",
            as: "memberData",
          },
        },
        {
          $addFields: {
            memberData: {
              $map: {
                input: "$memberData",
                as: "member",
                in: {
                  memberNick: "$$member.memberNick",
                  memberPhone: "$$member.memberPhone",
                },
              },
            },
          },
        },
      ])
      .exec();

    // 2) Ustunlar.
    const bookedGroomerIds = bookings.map((booking) => booking.groomerId);
    const groomerDocs = await this.groomerModel
      .find({
        $or: [
          { groomerStatus: GroomerStatus.ACTIVE, workDays: weekday },
          { _id: { $in: bookedGroomerIds } },
        ],
      })
      .sort({ createdAt: 1 })
      .lean<Groomer[]>()
      .exec();
    const groomers: ScheduleGroomer[] = groomerDocs.map((groomer, index) => ({
      _id: String(groomer._id),
      groomerName: groomer.groomerName,
      workStart: groomer.workStart,
      workEnd: groomer.workEnd,
      isWorking:
        groomer.groomerStatus === GroomerStatus.ACTIVE &&
        groomer.workDays.includes(weekday),
      column: index,
    }));
    const columnOf = new Map(groomers.map((g) => [g._id, g.column]));

    // 3) Qatorlar oralig'i (daqiqalarda, kun boshidan).
    const startOf = (booking: T) => toKstParts(new Date(booking.startAt)).minutes;
    const endOf = (booking: T) =>
      startOf(booking) +
      (new Date(booking.endAt).getTime() - new Date(booking.startAt).getTime()) /
        MINUTE_MS;
    const edges = [
      ...groomers.filter((g) => g.isWorking).map((g) => hhmmToMinutes(g.workStart)),
      ...bookings.map(startOf),
    ];
    const ends = [
      ...groomers.filter((g) => g.isWorking).map((g) => hhmmToMinutes(g.workEnd)),
      ...bookings.map(endOf),
    ];
    const rangeStart = edges.length
      ? Math.floor(Math.min(...edges) / SLOT_MINUTES) * SLOT_MINUTES
      : 0;
    const rangeEnd = ends.length
      ? Math.ceil(Math.max(...ends) / SLOT_MINUTES) * SLOT_MINUTES
      : 0;
    const rows: string[] = [];
    for (let m = rangeStart; m < rangeEnd; m += SLOT_MINUTES)
      rows.push(minutesToHhmm(m));

    const offHours = groomers.map((groomer) =>
      rows.map((row) => {
        const minutes = hhmmToMinutes(row);
        return (
          !groomer.isWorking ||
          minutes < hhmmToMinutes(groomer.workStart) ||
          minutes >= hhmmToMinutes(groomer.workEnd)
        );
      }),
    );

    // 4) Kartochkalar.
    const cards: ScheduleCard[] = bookings.map((booking) => {
      const pet: T = booking.petData[0] ?? {};
      const service: T = booking.serviceData[0] ?? {};
      const owner: T = booking.memberData[0] ?? {};
      const start = startOf(booking);
      const end = endOf(booking);
      return {
        bookingId: String(booking._id),
        bookingStatus: booking.bookingStatus,
        groomerId: String(booking.groomerId),
        column: columnOf.get(String(booking.groomerId)) ?? 0,
        rowStart: (start - rangeStart) / SLOT_MINUTES,
        rowSpan: Math.max(1, Math.ceil((end - start) / SLOT_MINUTES)),
        lane: 0,
        laneCount: 1,
        timeLabel: `${minutesToHhmm(start)}–${minutesToHhmm(end)}`,
        petName: pet.petName ?? "—",
        petSpecies: pet.petSpecies ?? "",
        petSize: booking.petSizeAtBooking,
        serviceName: service.serviceName ?? "—",
        memberNick: owner.memberNick ?? "—",
        memberPhone: owner.memberPhone ?? "",
        memberRequest: booking.memberRequest,
        groomerNote: booking.groomerNote,
        bookingPrice: booking.bookingPrice,
        actions: this.getAdminActions(booking.bookingStatus, booking.startAt),
        pet: {
          petName: pet.petName ?? "—",
          petSpecies: pet.petSpecies ?? "",
          petBreed: pet.petBreed,
          petWeightKg: pet.petWeightKg,
          petCareNotes: pet.petCareNotes ?? "",
          petAllergies: pet.petAllergies ?? [],
          petVaccinations: (pet.petVaccinations ?? []).map((v: T) => ({
            vaccineName: v.vaccineName,
            vaccinatedAt: toKstParts(new Date(v.vaccinatedAt)).date,
            nextDueAt: v.nextDueAt
              ? toKstParts(new Date(v.nextDueAt)).date
              : undefined,
          })),
        },
      };
    });
    this.assignLanes(cards);

    // 5) Statistika (dashboard getDashboardSummary bilan bir xil mantiq: faol = BOOKED + CHECKED_IN + DONE).
    const activeStatuses = [
      BookingStatus.BOOKED,
      BookingStatus.CHECKED_IN,
      BookingStatus.DONE,
    ];
    const countBy = (statuses: BookingStatus[]) =>
      bookings.filter((b) => statuses.includes(b.bookingStatus)).length;
    const stats: ScheduleStats = {
      total: countBy(activeStatuses),
      pending: countBy([BookingStatus.BOOKED]),
      inProgress: countBy([BookingStatus.CHECKED_IN]),
      done: countBy([BookingStatus.DONE]),
      cancelled: countBy([BookingStatus.CANCELLED, BookingStatus.NO_SHOW]),
      revenue: bookings
        .filter((b) => activeStatuses.includes(b.bookingStatus))
        .reduce((sum, b) => sum + b.bookingPrice, 0),
    };

    return {
      date: date,
      weekday: weekday,
      today: todayKst(),
      prevDate: addDays(date, -1),
      nextDate: addDays(date, 1),
      rows: rows,
      groomers: groomers,
      offHours: offHours,
      cards: cards,
      stats: stats,
    };
  }

  // ADMIN: bron statusini o'zgartirish (BOOKING_TRANSITIONS ga mos, shartli findOneAndUpdate bilan).
  //   BOOKED -> CHECKED_IN  (pet keldi)
  //   CHECKED_IN -> DONE    groomerNote ixtiyoriy; berilsa booking.groomerNote ga yoziladi VA pet.petCareNotes
  //                         shu izoh bilan almashtiriladi (petCareNotes ni faqat SHOP yozadi). Egasiga memberPoints +1.
  //   BOOKED -> CANCELLED   istalgan vaqtda (2 soat cheklovi faqat user uchun) — slotlar o'chiriladi (vaqt bo'shaydi).
  //   BOOKED -> NO_SHOW     faqat startAt + NO_SHOW_AFTER_MINUTES o'tgandan keyin, aks holda 400 — slotlar o'chiriladi.
  // Shartli update ({ _id, bookingStatus: eski }) tufayli ikki marta bosilsa ham o'tish (va ball) bir marta bo'ladi.
  public async updateBookingStatusByAdmin(
    input: BookingStatusInput,
  ): Promise<Booking> {
    const id = this.shapeId(input.bookingId, Message.BOOKING_NOT_FOUND);
    const nextStatus = input.bookingStatus;

    const booking = await this.bookingModel
      .findOne({ _id: id })
      .lean<Booking>()
      .exec();
    if (!booking)
      throw new Errors(HttpCode.NOT_FOUND, Message.BOOKING_NOT_FOUND);

    const prevStatus = booking.bookingStatus;
    if (!BOOKING_TRANSITIONS[prevStatus].includes(nextStatus))
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);
    if (nextStatus === BookingStatus.NO_SHOW && !this.canMarkNoShow(booking.startAt))
      throw new Errors(HttpCode.BAD_REQUEST, Message.NO_SHOW_TOO_EARLY);

    const update: T = { bookingStatus: nextStatus };
    const groomerNote =
      nextStatus === BookingStatus.DONE
        ? this.parseGroomerNote(input.groomerNote)
        : undefined;
    if (groomerNote) update.groomerNote = groomerNote;

    const result = await this.bookingModel
      .findOneAndUpdate(
        { _id: id, bookingStatus: prevStatus },
        { $set: update },
        { new: true },
      )
      .lean<Booking>()
      .exec();
    if (!result)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STATUS_TRANSITION);

    // Yon ta'sirlar — faqat o'tish muvaffaqiyatli bo'lgandan keyin.
    if (
      nextStatus === BookingStatus.CANCELLED ||
      nextStatus === BookingStatus.NO_SHOW
    ) {
      await this.bookingSlotModel.deleteMany({ bookingId: id }).exec();
    }
    if (nextStatus === BookingStatus.DONE) {
      if (groomerNote) {
        await this.petModel
          .updateOne(
            { _id: booking.petId },
            { $set: { petCareNotes: groomerNote } },
          )
          .exec();
      }
      await this.memberService.addUserPoint(
        { _id: booking.memberId } as Member,
        1,
      );
    }

    return result;
  }

  /** ADMIN DASHBOARD (faqat o'qish) */

  // Bugungi (KST) yig'ma: faol bronlar soni (BOOKED + CHECKED_IN + DONE), jarayondagi, tugagan,
  // kutilayotgan tushum (shu bronlar bookingPrice yig'indisi) va groomer bo'yicha bronlar soni.
  public async getDashboardSummary(date: string): Promise<DashboardSummary> {
    const dayStart = kstDate(date, 0);
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);
    const activeStatuses = [
      BookingStatus.BOOKED,
      BookingStatus.CHECKED_IN,
      BookingStatus.DONE,
    ];

    const rows: T[] = await this.bookingModel
      .aggregate([
        {
          $match: {
            startAt: { $gte: dayStart, $lt: dayEnd },
            bookingStatus: { $in: activeStatuses },
          },
        },
        {
          $group: {
            _id: { status: "$bookingStatus", groomerId: "$groomerId" },
            count: { $sum: 1 },
            revenue: { $sum: "$bookingPrice" },
          },
        },
      ])
      .exec();

    const summary: DashboardSummary = {
      date,
      todayBookings: 0,
      inProgress: 0,
      done: 0,
      expectedRevenue: 0,
      byGroomer: {},
    };
    for (const row of rows) {
      const groomerId = String(row._id.groomerId);
      summary.todayBookings += row.count;
      summary.expectedRevenue += row.revenue;
      summary.byGroomer[groomerId] =
        (summary.byGroomer[groomerId] ?? 0) + row.count;
      if (row._id.status === BookingStatus.CHECKED_IN)
        summary.inProgress += row.count;
      if (row._id.status === BookingStatus.DONE) summary.done += row.count;
    }
    return summary;
  }

  // "Next up": hozirdan keyin boshlanadigan eng yaqin BOOKED bronlar (pet, xizmat va groomer nomi bilan).
  public async getNextBookings(
    now: Date,
    limit: number,
  ): Promise<NextBooking[]> {
    const today = toKstParts(now).date;
    const rows: T[] = await this.bookingModel
      .aggregate([
        {
          $match: {
            bookingStatus: BookingStatus.BOOKED,
            startAt: { $gte: now },
          },
        },
        { $sort: { startAt: 1, _id: 1 } },
        { $limit: limit },
        {
          $lookup: {
            from: "pets",
            localField: "petId",
            foreignField: "_id",
            as: "petData",
          },
        },
        {
          $lookup: {
            from: "services",
            localField: "serviceId",
            foreignField: "_id",
            as: "serviceData",
          },
        },
        {
          $lookup: {
            from: "groomers",
            localField: "groomerId",
            foreignField: "_id",
            as: "groomerData",
          },
        },
      ])
      .exec();

    return rows.map((row) => {
      const parts = toKstParts(new Date(row.startAt));
      return {
        bookingId: String(row._id),
        date: parts.date,
        time: minutesToHhmm(parts.minutes),
        isToday: parts.date === today,
        petName: row.petData[0]?.petName ?? "—",
        petSpecies: row.petData[0]?.petSpecies ?? "",
        petSize: row.petSizeAtBooking,
        serviceName: row.serviceData[0]?.serviceName ?? "—",
        groomerName: row.groomerData[0]?.groomerName ?? "—",
      };
    });
  }

  /** Yordamchi funksiyalar */

  // NO_SHOW faqat bron boshlanganidan NO_SHOW_AFTER_MINUTES o'tgandan keyin mumkin.
  private canMarkNoShow(startAt: Date): boolean {
    return (
      Date.now() >=
      new Date(startAt).getTime() + NO_SHOW_AFTER_MINUTES * MINUTE_MS
    );
  }

  // Admin kartochkasida ko'rinadigan tugmalar: BOOKING_TRANSITIONS dagi o'tishlar,
  // NO_SHOW esa faqat vaqti kelganda (aks holda server baribir 400 qaytaradi).
  private getAdminActions(status: BookingStatus, startAt: Date): BookingStatus[] {
    return BOOKING_TRANSITIONS[status].filter(
      (next) => next !== BookingStatus.NO_SHOW || this.canMarkNoShow(startAt),
    );
  }

  // groomerNote ixtiyoriy: berilsa string va GROOMER_NOTE_MAX_LENGTH belgidan oshmasligi kerak, aks holda 400.
  // Bo'sh (yoki faqat bo'shliq) bo'lsa undefined — eski petCareNotes o'chib ketmaydi.
  private parseGroomerNote(value: any): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== "string" || value.length > GROOMER_NOTE_MAX_LENGTH)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_GROOMER_NOTE);
    const note = value.trim();
    return note === "" ? undefined : note;
  }

  // Bir groomer ustunida vaqti kesishgan kartochkalarni (masalan CANCELLED + o'sha vaqtdagi yangi bron)
  // yonma-yon "yo'lak"larga (lane) taqsimlaydi: har kartochka bo'sh bo'lgan birinchi yo'lakka tushadi.
  // laneCount faqat bir-biri bilan kesishgan guruh (cluster) ichida hisoblanadi — kesishmagan kartochkalar to'liq kenglikda qoladi.
  private assignLanes(cards: ScheduleCard[]): void {
    const byColumn = new Map<number, ScheduleCard[]>();
    for (const card of cards) {
      byColumn.set(card.column, [...(byColumn.get(card.column) ?? []), card]);
    }
    for (const columnCards of byColumn.values()) {
      columnCards.sort((a, b) => a.rowStart - b.rowStart);
      let cluster: ScheduleCard[] = [];
      let laneEnds: number[] = [];
      let clusterEnd = -1;
      const closeCluster = () => {
        for (const card of cluster) card.laneCount = laneEnds.length;
        cluster = [];
        laneEnds = [];
      };
      for (const card of columnCards) {
        if (card.rowStart >= clusterEnd) closeCluster();
        let lane = laneEnds.findIndex((end) => end <= card.rowStart);
        if (lane === -1) lane = laneEnds.push(0) - 1;
        laneEnds[lane] = card.rowStart + card.rowSpan;
        card.lane = lane;
        cluster.push(card);
        clusterEnd = Math.max(clusterEnd, card.rowStart + card.rowSpan);
      }
      closeCluster();
    }
  }

  // Kompensatsiya: muvaffaqiyatsiz bronning kiritilgan slotlari va booking'ning o'zi o'chiriladi.
  // Bu yerdagi xato asl xatoni yashirmasligi uchun faqat log qilinadi.
  private async rollbackBooking(bookingId: any): Promise<void> {
    try {
      await this.bookingSlotModel.deleteMany({ bookingId: bookingId }).exec();
      await this.bookingModel.deleteOne({ _id: bookingId }).exec();
    } catch (err) {
      console.error("Error, rollbackBooking: ", err);
    }
  }

  // E11000 xatosida qaysi index kalitlari buzilganini qaytaradi (masalan ["petId", "slotStart"]).
  // MUHIM: insertMany xatosi (MongoBulkWriteError) da keyPattern YO'Q (sinovda tekshirilgan) —
  // shuning uchun asosiy yo'l: writeErrors[0].err.errmsg dagi index nomi ("index: petId_1_slotStart_1 dup key: ...").
  // keyPattern faqat bitta hujjat yozilganda (create/save) keladi; u holat uchun zaxira sifatida qoldirilgan.
  private getDuplicateKeyFields(err: any): string[] {
    const message = String(
      err?.writeErrors?.[0]?.err?.errmsg ?? err?.errmsg ?? err?.message ?? "",
    );
    if (message.includes("petId_1_slotStart_1")) return ["petId", "slotStart"];
    if (message.includes("groomerId_1_slotStart_1"))
      return ["groomerId", "slotStart"];

    return err?.keyPattern ? Object.keys(err.keyPattern) : [];
  }

  // startAt: aniq mintaqa (Z yoki +09:00 kabi) ko'rsatilgan ISO string bo'lishi shart —
  // mintaqasiz "2026-12-12T10:00:00" server mintaqasida talqin qilinib, noto'g'ri vaqt bo'lib qolardi. Aks holda 400.
  private parseStartAt(value: any): Date {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)
    )
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_DATE);
    const date = new Date(value);
    if (isNaN(date.getTime()))
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_DATE);
    return date;
  }

  // memberRequest ixtiyoriy: berilsa string va MEMBER_REQUEST_MAX_LENGTH belgidan oshmasligi kerak, aks holda 400.
  private parseMemberRequest(value: any): string | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value !== "string" || value.length > MEMBER_REQUEST_MAX_LENGTH)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_MEMBER_REQUEST);
    return value.trim();
  }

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
