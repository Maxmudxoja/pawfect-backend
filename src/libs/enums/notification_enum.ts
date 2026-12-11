// BILDIRISHNOMA (Notification) enum'lari va konstantalari.

// Bildirishnoma turi:
// VACCINE_DUE      — pet'ning emlash muddati yaqinlashdi (kunlik ish, 09:00)
// BOOKING_REMINDER — ertangi bron haqida eslatma (kunlik ish, 09:00)
// BOOKING_NO_SHOW  — bron NO_SHOW bo'ldi (10 daqiqalik ish: avtomatik yoki admin belgilagan)
export enum NotificationType {
  VACCINE_DUE = "VACCINE_DUE",
  BOOKING_REMINDER = "BOOKING_REMINDER",
  BOOKING_NO_SHOW = "BOOKING_NO_SHOW",
}

// Bildirishnoma 90 kundan keyin MongoDB TTL index'i orqali avtomatik o'chadi.
export const NOTIFICATION_TTL_DAYS = 90;

// GET /notification/my sahifalash: limit default 10, eng ko'pi 50.
export const NOTIFICATION_DEFAULT_LIMIT = 10;
export const NOTIFICATION_MAX_LIMIT = 50;

// KUNLIK ESLATMALAR ISHI (src/jobs/dailyReminders.job.ts), Asia/Seoul vaqtida har kuni 09:00.
export const DAILY_REMINDER_HOUR = 9;
export const DAILY_REMINDER_CRON = `0 ${DAILY_REMINDER_HOUR} * * *`;

// Emlash eslatmasi: nextDueAt bugundan boshlab shuncha kun ichida (bugun + 7 kun, ikkalasi ham kiradi) bo'lsa.
export const VACCINE_DUE_DAYS = 7;
