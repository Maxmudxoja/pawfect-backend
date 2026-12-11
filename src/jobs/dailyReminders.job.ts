// KUNLIK ESLATMALAR ISHI (har kuni 09:00, Asia/Seoul; server 09:00 dan keyin ishga tushsa — bir marta catch-up).
// Idempotent: bildirishnomalar NotificationService.createOnce bilan yoziladi, unique index dublikatga yo'l qo'ymaydi.
// a) VACCINE_DUE: ACTIVE pet'ning emlashi nextDueAt bugundan VACCINE_DUE_DAYS kun ichida -> egasiga (faqat ACTIVE member).
//    dedupeKey = "<vaccineName>:<nextDueAt KST sana>" — 7 kun davomida har kuni ishlasa ham bitta xabar.
// b) BOOKING_REMINDER: ertangi (KST) BOOKED bronlar -> egasiga (faqat ACTIVE member). dedupeKey = bron sanasi.
import PetModel from "../schema/Pet_model";
import BookingModel from "../schema/Booking_model";
import NotificationService from "../models/Notification.service";
import { bookingDetailsLookup } from "./bookingCleanup.job";
import { BookingStatus } from "../libs/enums/booking_enum";
import { PetStatus } from "../libs/enums/pet_enum";
import { MemberStatus } from "../libs/enums/member_enum";
import {
  NotificationType,
  VACCINE_DUE_DAYS,
} from "../libs/enums/notification_enum";
import { addDays, kstDate, minutesToHhmm, toKstParts } from "../libs/utils/kst";

const notificationService = new NotificationService();

export interface DailyRemindersResult {
  vaccineDueNotified: number;
  bookingRemindersNotified: number;
}

// Butun kunlik ish. now — sinov uchun berilishi mumkin, odatda hozirgi vaqt.
export async function runDailyReminders(
  now: Date = new Date(),
): Promise<DailyRemindersResult> {
  const today = toKstParts(now).date;
  const vaccineDueNotified = await notifyVaccinesDue(today);
  const bookingRemindersNotified = await remindTomorrowBookings(today);
  return { vaccineDueNotified, bookingRemindersNotified };
}

// Member faqat ACTIVE bo'lsa (BLOCK / DELETE bo'lganlarga xabar yozilmaydi). memberField — member id turgan maydon.
function activeMemberOnly(memberField: string): any[] {
  return [
    {
      $lookup: {
        from: "members",
        localField: memberField,
        foreignField: "_id",
        as: "owner",
        pipeline: [
          { $match: { memberStatus: MemberStatus.ACTIVE } },
          { $project: { _id: 1 } },
        ],
      },
    },
    { $match: { "owner.0": { $exists: true } } },
  ];
}

// a) Emlash muddati yaqin: KST bo'yicha [bugun 00:00, bugun + VACCINE_DUE_DAYS + 1 kun 00:00) oralig'idagi nextDueAt.
async function notifyVaccinesDue(today: string): Promise<number> {
  const from = kstDate(today, 0);
  const to = kstDate(addDays(today, VACCINE_DUE_DAYS + 1), 0);
  const dues = await PetModel.aggregate([
    {
      $match: {
        petStatus: PetStatus.ACTIVE,
        "petVaccinations.nextDueAt": { $gte: from, $lt: to },
      },
    },
    { $unwind: "$petVaccinations" },
    { $match: { "petVaccinations.nextDueAt": { $gte: from, $lt: to } } },
    ...activeMemberOnly("ownerId"),
    {
      $project: {
        ownerId: 1,
        petName: 1,
        vaccineName: "$petVaccinations.vaccineName",
        nextDueAt: "$petVaccinations.nextDueAt",
      },
    },
  ]).exec();

  let created = 0;
  for (const due of dues) {
    const dueDate = toKstParts(due.nextDueAt).date;
    const isNew = await notificationService.createOnce({
      memberId: due.ownerId,
      notificationType: NotificationType.VACCINE_DUE,
      notificationRefId: due._id,
      dedupeKey: `${due.vaccineName}:${dueDate}`,
      notificationTitle: "Vaccination due soon",
      notificationMessage: `${due.petName}'s ${due.vaccineName} vaccination is due on ${dueDate}.`,
      notificationData: {
        petName: due.petName,
        vaccineName: due.vaccineName,
        nextDueAt: due.nextDueAt,
      },
    });
    if (isNew) created++;
  }
  return created;
}

// b) Ertangi BOOKED bronlar: KST bo'yicha [ertaga 00:00, indinga 00:00).
async function remindTomorrowBookings(today: string): Promise<number> {
  const tomorrow = addDays(today, 1);
  const bookings = await BookingModel.aggregate([
    {
      $match: {
        bookingStatus: BookingStatus.BOOKED,
        startAt: {
          $gte: kstDate(tomorrow, 0),
          $lt: kstDate(addDays(tomorrow, 1), 0),
        },
      },
    },
    ...activeMemberOnly("memberId"),
    ...bookingDetailsLookup(),
  ]).exec();

  let created = 0;
  for (const booking of bookings) {
    const when = toKstParts(booking.startAt);
    const time = minutesToHhmm(when.minutes);
    const isNew = await notificationService.createOnce({
      memberId: booking.memberId,
      notificationType: NotificationType.BOOKING_REMINDER,
      notificationRefId: booking._id,
      dedupeKey: when.date,
      notificationTitle: "Grooming appointment tomorrow",
      notificationMessage: `Reminder: ${booking.petName}'s ${booking.serviceName} with ${booking.groomerName} is tomorrow (${when.date}) at ${time}.`,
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
