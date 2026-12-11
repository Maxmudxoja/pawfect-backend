// AVTOMATIK ISHLAR (node-cron 4.x). server.ts MongoDB ga ulangandan KEYIN startJobs() ni chaqiradi.
// .env da CRON_ENABLED=false bo'lsa hech qaysi ish ishga tushmaydi (berilmasa — yoqilgan).
// Bir nechta server (instance) ishlatilsa CRON_ENABLED=true faqat BITTASIDA bo'lishi kerak: lock faqat bitta jarayon ichida.
// Jadval Asia/Seoul vaqtida; node-cron 4 da schedule() ishni darhol (start chaqirmasdan) faollashtiradi.
import cron from "node-cron";
import { runExclusive } from "./runner";
import { runBookingCleanup } from "./bookingCleanup.job";
import { runDailyReminders } from "./dailyReminders.job";
import { BOOKING_CLEANUP_CRON } from "../libs/enums/booking_enum";
import {
  DAILY_REMINDER_CRON,
  DAILY_REMINDER_HOUR,
} from "../libs/enums/notification_enum";
import { KST_TIMEZONE, toKstParts } from "../libs/utils/kst";

// Ish nomi -> bajaruvchi funksiya. `npm run jobs:run` ham shu ro'yxatdan foydalanadi.
// label — log'dagi belgi (masalan " (catch-up)").
export const JOBS = {
  cleanup: (label = "") =>
    runExclusive("bookingCleanup", () => runBookingCleanup(), label),
  daily: (label = "") =>
    runExclusive("dailyReminders", () => runDailyReminders(), label),
};

// Cron ishlarini ro'yxatdan o'tkazadi. CRON_ENABLED=false bo'lsa hech narsa qilmaydi.
export function startJobs(): void {
  if (process.env.CRON_ENABLED === "false") {
    console.info("[job] CRON_ENABLED=false — avtomatik ishlar o'chirilgan");
    return;
  }

  // noOverlap: node-cron ham oldingi ishga tushish tugamaguncha keyingisini boshlamaydi (runExclusive bilan birga).
  cron.schedule(BOOKING_CLEANUP_CRON, () => JOBS.cleanup(), {
    name: "bookingCleanup",
    timezone: KST_TIMEZONE,
    noOverlap: true,
  });
  cron.schedule(DAILY_REMINDER_CRON, () => JOBS.daily(), {
    name: "dailyReminders",
    timezone: KST_TIMEZONE,
    noOverlap: true,
  });

  console.info(
    `[job] Avtomatik ishlar yoqildi (${KST_TIMEZONE}): bookingCleanup "${BOOKING_CLEANUP_CRON}", dailyReminders "${DAILY_REMINDER_CRON}"`,
  );

  // CATCH-UP: server KST 09:00 dan keyin ishga tushgan bo'lsa (masalan 09:00 da o'chiq edi), kunlik ish bir marta darhol
  // bajariladi. Bugun allaqachon ishlagan bo'lsa ham zarari yo'q — createOnce dublikat yozmaydi.
  if (toKstParts(new Date()).minutes >= DAILY_REMINDER_HOUR * 60) {
    void JOBS.daily(" (catch-up)");
  }
}
