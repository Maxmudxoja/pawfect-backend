// AVTOMATIK ISHLAR (node-cron 4.x). server.ts MongoDB ga ulangandan KEYIN startJobs() ni chaqiradi.
// .env da CRON_ENABLED=false bo'lsa hech qaysi ish ishga tushmaydi (berilmasa — yoqilgan).
// Bir nechta server (instance) ishlatilsa CRON_ENABLED=true faqat BITTASIDA bo'lishi kerak: lock faqat bitta jarayon ichida.
// Jadval Asia/Seoul vaqtida; node-cron 4 da schedule() ishni darhol (start chaqirmasdan) faollashtiradi.
import cron from "node-cron";
import { runExclusive } from "./runner";
import { runBookingCleanup } from "./bookingCleanup.job";
import { BOOKING_CLEANUP_CRON } from "../libs/enums/booking_enum";
import { KST_TIMEZONE } from "../libs/utils/kst";

// Ish nomi -> bajaruvchi funksiya. `npm run jobs:run` ham shu ro'yxatdan foydalanadi.
export const JOBS = {
  cleanup: () => runExclusive("bookingCleanup", () => runBookingCleanup()),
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

  console.info(
    `[job] Avtomatik ishlar yoqildi (${KST_TIMEZONE}): bookingCleanup "${BOOKING_CLEANUP_CRON}"`,
  );
}
