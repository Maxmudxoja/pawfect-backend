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
