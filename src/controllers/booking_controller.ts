// BOOKING CONTROLLER (SPA / React): grooming bron uchun HTTP qatlami. Vazifasi: req dan ma'lumotni olish ->
// WHITELIST qilish -> service'ga berish -> JSON qaytarish. Barcha route'lar verifyAuth orqali o'tadi (req.member doim bor).
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { Response } from "express";
import { T } from "../libs/types/common";
import BookingService from "../models/Booking.service";
import { AdminRequest, ExtendedRequest } from "../libs/types/member";
import { isValidDateString, todayKst } from "../libs/utils/kst";
import {
  AvailabilityInquiry,
  BookingInput,
  BookingInquiry,
  BookingStatusInput,
} from "../libs/types/booking";
import {
  BookingStatus,
  GROOMER_NOTE_MAX_LENGTH,
} from "../libs/enums/booking_enum";
import Errors, { HttpCode, Message } from "../libs/Errors";

const bookingService = new BookingService();
// Barcha handler'lar shu objectga metod sifatida qo'shiladi va router'da bookingController.xxx ko'rinishida ishlatiladi.
const bookingController: T = {};

// GET /booking/availability?serviceId=&petId=&date=YYYY-MM-DD[&groomerId=] -> bo'sh vaqtlar (AvailableSlot[]).
// serviceId, petId, date majburiy, bo'lmasa 400.
bookingController.getAvailability = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getAvailability");
    const { serviceId, petId, date, groomerId } = req.query;
    if (!serviceId || !petId || !date)
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

    const inquiry = { serviceId, petId, date } as AvailabilityInquiry;
    if (groomerId !== undefined) inquiry.groomerId = groomerId as string;

    const result = await bookingService.getAvailability(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getAvailability ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /booking/create -> body'dan FAQAT petId, serviceId, groomerId, startAt, memberRequest olinadi (whitelist).
// bookingPrice, bookingDurationMin, endAt, memberId kabi maydonlar kelsa ham e'tiborsiz qoladi — ularni server hisoblaydi.
// Muvaffaqiyatli bo'lsa 201, vaqt band bo'lsa 409.
bookingController.createBooking = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("createBooking");
    const body = req.body ?? {};
    const input: BookingInput = {
      petId: body.petId,
      serviceId: body.serviceId,
      groomerId: body.groomerId,
      startAt: body.startAt,
      memberRequest: body.memberRequest,
    };

    const result = await bookingService.createBooking(req.member, input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error createBooking ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /booking/my?bookingStatus=&page=&limit= -> shu user'ning bronlari (petData, serviceData, groomerData bilan).
// page default 1, limit default 10 (1..50). bookingStatus BookingStatus enum'ida bo'lmasa yoki page/limit noto'g'ri bo'lsa 400.
bookingController.getMyBookings = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMyBookings");
    const { bookingStatus, page, limit } = req.query;
    const inquiry: BookingInquiry = {
      page: parsePositiveInt(page, 1, Number.MAX_SAFE_INTEGER),
      limit: parsePositiveInt(limit, 10, 50),
    };

    if (bookingStatus !== undefined) {
      const status = String(bookingStatus);
      if (!Object.values(BookingStatus).includes(status as BookingStatus))
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      inquiry.bookingStatus = status as BookingStatus;
    }

    const result = await bookingService.getMyBookings(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getMyBookings ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /booking/cancel -> body: { bookingId }. Faqat o'zining BOOKED broni, boshlanishiga kamida 120 daqiqa qolgan bo'lsa.
bookingController.cancelBooking = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("cancelBooking");
    const result = await bookingService.cancelBooking(
      req.member,
      req.body?.bookingId,
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error cancelBooking ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

/**SSR*/

// GET /admin/booking/schedule?date=YYYY-MM-DD -> kunlik grooming jadvali ("schedule" EJS sahifasi).
// date berilmasa yoki noto'g'ri bo'lsa — bugun (Koreya vaqti). Xato bo'lsa alert bilan /admin ga qaytaradi.
bookingController.getSchedule = async (req: AdminRequest, res: Response) => {
  try {
    console.log("getSchedule");
    const date = isValidDateString(req.query.date)
      ? String(req.query.date)
      : todayKst();

    const schedule = await bookingService.getDaySchedule(date);
    res.render("schedule", {
      schedule: schedule,
      groomerNoteMaxLength: GROOMER_NOTE_MAX_LENGTH,
    });
  } catch (err) {
    console.log("Error getSchedule ", err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.send(
      ` <script> alert("${message}"); window.location.replace("/admin")</script>`,
    );
  }
};

// POST /admin/booking/status -> body: { bookingId, bookingStatus, groomerNote? }. Faqat shu uch maydon olinadi (whitelist).
// JSON javob (jadval sahifasidagi JS axios bilan chaqiradi, keyin sahifani yangilaydi). bookingStatus enum'da bo'lmasa 400;
// o'tish qoidalari (BOOKING_TRANSITIONS, NO_SHOW vaqti) service'da tekshiriladi.
bookingController.updateBookingStatusByAdmin = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    console.log("updateBookingStatusByAdmin");
    const body = req.body ?? {};
    if (!Object.values(BookingStatus).includes(body.bookingStatus))
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

    const input: BookingStatusInput = {
      bookingId: body.bookingId,
      bookingStatus: body.bookingStatus,
      groomerNote: body.groomerNote,
    };

    const result = await bookingService.updateBookingStatusByAdmin(input);
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error updateBookingStatusByAdmin ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// Query qiymatini musbat butun songa o'giradi: berilmasa default, 1..max oralig'ida bo'lmasa 400.
function parsePositiveInt(value: any, defaultValue: number, max: number) {
  if (value === undefined) return defaultValue;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > max)
    throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
  return num;
}

export default bookingController;
