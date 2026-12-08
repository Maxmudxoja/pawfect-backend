// BRON TOZALASH ISHI (har 10 daqiqada, Asia/Seoul). Hammasi idempotent: ikki marta ishlasa ham natija bir xil.
// a) Avtomatik NO_SHOW: BOOKED va startAt + AUTO_NO_SHOW_AFTER_MINUTES o'tgan -> NO_SHOW (shartli atomik yangilash), slotlari o'chadi.
//    Keyin oxirgi NO_SHOW_NOTIFY_LOOKBACK_DAYS kundagi BARCHA NO_SHOW bronlar (admin belgilaganlari ham) egasiga BOOKING_NO_SHOW
//    bildirishnomasi "bo'lmasa yoziladi" — server status va xabar orasida o'chib qolsa ham keyingi ishda tiklanadi.
// b) Buzilgan bron: BOOKED, yaratilganiga SLOTLESS_BOOKING_GRACE_MINUTES dan ko'p, lekin slotlari kutilgandan kam (0 yoki qisman)
//    -> bron va uning slotlari o'chiriladi (createBooking slotlarni yozishdan oldin server o'chib qolgan holat).
// c) Yetim slotlar: broni yo'q yoki broni BOOKED / CHECKED_IN bo'lmagan slotlar -> o'chiriladi (DONE bronlarniki ham — o'tgan vaqt).
import BookingModel from "../schema/Booking_model";
import BookingSlotModel from "../schema/BookingSlot_model";
import NotificationService from "../models/Notification.service";
import {
  AUTO_NO_SHOW_AFTER_MINUTES,
  BookingStatus,
  NO_SHOW_NOTIFY_LOOKBACK_DAYS,
  SLOT_MINUTES,
  SLOTLESS_BOOKING_GRACE_MINUTES,
} from "../libs/enums/booking_enum";
import { NotificationType } from "../libs/enums/notification_enum";
import { DAY_MS, MINUTE_MS, minutesToHhmm, toKstParts } from "../libs/utils/kst";

const notificationService = new NotificationService();

export interface BookingCleanupResult {
  noShowMarked: number;
  noShowNotified: number;
  brokenBookingsRemoved: number;
  orphanSlotsRemoved: number;
}

// Butun tozalash ishi. now — sinov uchun berilishi mumkin, odatda hozirgi vaqt.
export async function runBookingCleanup(
  now: Date = new Date(),
): Promise<BookingCleanupResult> {
  const noShowMarked = await markNoShows(now);
  const noShowNotified = await notifyNoShows(now);
  const brokenBookingsRemoved = await removeBrokenBookings(now);
  const orphanSlotsRemoved = await removeOrphanSlots();
  return { noShowMarked, noShowNotified, brokenBookingsRemoved, orphanSlotsRemoved };
}

// a1) Vaqti o'tgan BOOKED bronlarni NO_SHOW qiladi. Har bron alohida shartli yangilanadi: { _id, BOOKED, startAt <= chegara } —
// shu orada admin statusni o'zgartirgan bo'lsa (CHECKED_IN, CANCELLED) hech narsa qilinmaydi. Yangilangan bronning slotlari o'chadi.
async function markNoShows(now: Date): Promise<number> {
  const deadline = new Date(now.getTime() - AUTO_NO_SHOW_AFTER_MINUTES * MINUTE_MS);
  const candidates = await BookingModel.find(
    { bookingStatus: BookingStatus.BOOKED, startAt: { $lte: deadline } },
    { _id: 1 },
  )
    .lean()
    .exec();

  let marked = 0;
  for (const candidate of candidates) {
    const updated = await BookingModel.findOneAndUpdate(
      {
        _id: candidate._id,
        bookingStatus: BookingStatus.BOOKED,
        startAt: { $lte: deadline },
      },
      { $set: { bookingStatus: BookingStatus.NO_SHOW } },
    ).exec();
    if (!updated) continue;
    marked++;
    await BookingSlotModel.deleteMany({ bookingId: candidate._id }).exec();
  }
  return marked;
}

// a2) Oxirgi NO_SHOW_NOTIFY_LOOKBACK_DAYS kundagi NO_SHOW bronlar uchun bildirishnoma (yo'q bo'lsagina) yoziladi.
// dedupeKey = bron sanasi (KST), refId = bookingId -> bitta bronga bitta xabar. Yangi yozilganlar soni qaytadi.
async function notifyNoShows(now: Date): Promise<number> {
  const since = new Date(now.getTime() - NO_SHOW_NOTIFY_LOOKBACK_DAYS * DAY_MS);
  const bookings = await BookingModel.aggregate([
    {
      $match: {
        bookingStatus: BookingStatus.NO_SHOW,
        startAt: { $gte: since, $lte: now },
      },
    },
    ...bookingDetailsLookup(),
  ]).exec();

  let created = 0;
  for (const booking of bookings) {
    const when = toKstParts(booking.startAt);
    const time = minutesToHhmm(when.minutes);
    const isNew = await notificationService.createOnce({
      memberId: booking.memberId,
      notificationType: NotificationType.BOOKING_NO_SHOW,
      notificationRefId: booking._id,
      dedupeKey: when.date,
      notificationTitle: "Missed grooming appointment",
      notificationMessage: `${booking.petName}'s ${booking.serviceName} with ${booking.groomerName} on ${when.date} at ${time} was marked as no-show.`,
      notificationData: {
        petName: booking.petName,
        startAt: booking.startAt,
        groomerName: booking.groomerName,
        serviceName: booking.serviceName,
      },
    });
    if (isNew) created++;
  }
  return created;
}

// b) Buzilgan BOOKED bronlar: slotlar soni kutilgandan (ceil(davomiylik / SLOT_MINUTES)) kam. Avval bron shartli o'chiriladi
// ({ _id, BOOKED }), keyin uning slotlari — o'chirish muvaffaqiyatli bo'lgan bronlar soni qaytadi.
async function removeBrokenBookings(now: Date): Promise<number> {
  const createdBefore = new Date(
    now.getTime() - SLOTLESS_BOOKING_GRACE_MINUTES * MINUTE_MS,
  );
  const broken = await BookingModel.aggregate([
    {
      $match: {
        bookingStatus: BookingStatus.BOOKED,
        createdAt: { $lte: createdBefore },
      },
    },
    {
      $lookup: {
        from: "bookingSlots",
        localField: "_id",
        foreignField: "bookingId",
        as: "slots",
      },
    },
    {
      $project: {
        slotCount: { $size: "$slots" },
        expectedSlots: {
          $ceil: { $divide: ["$bookingDurationMin", SLOT_MINUTES] },
        },
      },
    },
    { $match: { $expr: { $lt: ["$slotCount", "$expectedSlots"] } } },
  ]).exec();

  let removed = 0;
  for (const booking of broken) {
    const result = await BookingModel.deleteOne({
      _id: booking._id,
      bookingStatus: BookingStatus.BOOKED,
    }).exec();
    if (result.deletedCount !== 1) continue;
    removed++;
    await BookingSlotModel.deleteMany({ bookingId: booking._id }).exec();
  }
  return removed;
}

// c) Broni yo'q yoki broni BOOKED / CHECKED_IN bo'lmagan slotlar o'chiriladi. O'chirilgan slotlar soni qaytadi.
async function removeOrphanSlots(): Promise<number> {
  const orphans = await BookingSlotModel.aggregate([
    {
      $lookup: {
        from: "bookings",
        localField: "bookingId",
        foreignField: "_id",
        as: "booking",
      },
    },
    {
      $match: {
        "booking.bookingStatus": {
          $nin: [BookingStatus.BOOKED, BookingStatus.CHECKED_IN],
        },
      },
    },
    { $project: { _id: 1 } },
  ]).exec();
  if (orphans.length === 0) return 0;

  const result = await BookingSlotModel.deleteMany({
    _id: { $in: orphans.map((slot) => slot._id) },
  }).exec();
  return result.deletedCount;
}

// Bildirishnoma matni uchun bron tafsilotlari: petName, serviceName, groomerName (faqat nomlar, boshqa maydon olinmaydi).
// Nom topilmasa "—" qo'yiladi.
export function bookingDetailsLookup(): any[] {
  const nameOf = (from: string, localField: string, field: string) => [
    {
      $lookup: {
        from,
        localField,
        foreignField: "_id",
        as: field,
        pipeline: [{ $project: { _id: 0, name: `$${field}` } }],
      },
    },
    { $set: { [field]: { $ifNull: [{ $first: `$${field}.name` }, "—"] } } },
  ];
  return [
    ...nameOf("pets", "petId", "petName"),
    ...nameOf("services", "serviceId", "serviceName"),
    ...nameOf("groomers", "groomerId", "groomerName"),
  ];
}
