// BOOKING CONTROLLER (SPA / React): grooming bron uchun HTTP qatlami. Vazifasi: req dan ma'lumotni olish ->
// WHITELIST qilish -> service'ga berish -> JSON qaytarish. Barcha route'lar verifyAuth orqali o'tadi (req.member doim bor).
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { Response } from "express";
import { T } from "../libs/types/common";
import BookingService from "../models/Booking.service";
import { ExtendedRequest } from "../libs/types/member";
import { AvailabilityInquiry, BookingInput } from "../libs/types/booking";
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

export default bookingController;
