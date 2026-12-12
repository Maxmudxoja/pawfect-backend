// Bron holati (hayot sikli):
// BOOKED -> CHECKED_IN -> DONE        normal yo'l
// BOOKED -> CANCELLED                 egasi yoki admin bekor qildi
// BOOKED -> NO_SHOW                   cron: boshlanish vaqtidan 30 daqiqa o'tdi, kelmadi
export enum BookingStatus {
  BOOKED = "BOOKED",
  CHECKED_IN = "CHECKED_IN",
  DONE = "DONE",
  CANCELLED = "CANCELLED",
  NO_SHOW = "NO_SHOW",
}

// Qaysi holatdan qaysi holatga o'tish mumkin. Service shu jadval bilan tekshiradi,
// shunda user statusni "DONE" deb o'zi yuborib qo'ya olmaydi (Burak'dagi xato takrorlanmaydi).
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.BOOKED]: [
    BookingStatus.CHECKED_IN,
    BookingStatus.CANCELLED,
    BookingStatus.NO_SHOW,
  ],
  [BookingStatus.CHECKED_IN]: [BookingStatus.DONE],
  [BookingStatus.DONE]: [],
  [BookingStatus.CANCELLED]: [],
  [BookingStatus.NO_SHOW]: [],
};

// Hali yakunlanmagan (aktiv) statuslar: BOOKING_TRANSITIONS da keyingi o'tishi bor bo'lganlar (hozir BOOKED, CHECKED_IN).
// Jadval o'zgarsa ro'yxat avtomatik moslashadi.
export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = (
  Object.keys(BOOKING_TRANSITIONS) as BookingStatus[]
).filter((status) => BOOKING_TRANSITIONS[status].length > 0);

// O'tgan (yakunlangan, lekin bekor qilinmagan) statuslar: keyingi o'tishi yo'q, CANCELLED dan tashqari (hozir DONE, NO_SHOW).
export const PAST_BOOKING_STATUSES: BookingStatus[] = (
  Object.keys(BOOKING_TRANSITIONS) as BookingStatus[]
).filter(
  (status) =>
    BOOKING_TRANSITIONS[status].length === 0 &&
    status !== BookingStatus.CANCELLED,
);

// GET /booking/my?scope= qiymatlari (URL parametri bo'lgani uchun kichik harfda):
//   upcoming  -> ACTIVE_BOOKING_STATUSES, eng yaqini tepada (startAt o'suvchi)
//   past      -> PAST_BOOKING_STATUSES, eng yangisi tepada (startAt kamayuvchi)
//   cancelled -> CANCELLED, eng yangisi tepada
export const BOOKING_SCOPES = ["upcoming", "past", "cancelled"] as const;
export type BookingScope = (typeof BOOKING_SCOPES)[number];
export const BOOKING_SCOPE_STATUSES: Record<BookingScope, BookingStatus[]> = {
  upcoming: ACTIVE_BOOKING_STATUSES,
  past: PAST_BOOKING_STATUSES,
  cancelled: [BookingStatus.CANCELLED],
};

// Jadval qadami: hamma vaqtlar 30 daqiqalik bo'laklarga bo'linadi (10:00, 10:30, 11:00 ...).
export const SLOT_MINUTES = 30;

// Oldindan bron muddati: startAt kamida hozirdan shuncha daqiqa keyin bo'lishi kerak (availability ham, create ham).
export const BOOKING_LEAD_MINUTES = 60;

// Bron oynasi: bugundan (Koreya vaqti) boshlab shuncha kun ichida bron qilish mumkin.
export const BOOKING_MAX_DAYS = 30;

// Egasining iltimosi (memberRequest) maksimal uzunligi, belgilarda.
export const MEMBER_REQUEST_MAX_LENGTH = 500;

// Bekor qilish chegarasi: boshlanishiga shuncha daqiqadan kam qolgan bronni egasi bekor qila olmaydi.
export const CANCEL_LIMIT_MINUTES = 120;

// Admin bronni NO_SHOW (kelmadi) deb belgilashi mumkin bo'lgan vaqt: boshlanishidan shuncha daqiqa o'tgandan keyin.
export const NO_SHOW_AFTER_MINUTES = 30;

// Groomer izohi (groomerNote -> pet.petCareNotes) maksimal uzunligi, belgilarda.
export const GROOMER_NOTE_MAX_LENGTH = 1000;

// AVTOMATIK ISHLAR (src/jobs/bookingCleanup.job.ts, har 10 daqiqada):
// BOOKED bron boshlanishidan shuncha daqiqa o'tsa avtomatik NO_SHOW bo'ladi (admin qo'lda 30 daqiqadan keyin qila oladi).
export const AUTO_NO_SHOW_AFTER_MINUTES = 60;

// Slotsiz (yoki slotlari to'liq bo'lmagan) BOOKED bron yaratilganiga shuncha daqiqa o'tsa buzilgan hisoblanib o'chiriladi.
export const SLOTLESS_BOOKING_GRACE_MINUTES = 5;

// NO_SHOW bildirishnomasi startAt'i oxirgi shuncha kun ichidagi NO_SHOW bronlar uchun yoziladi (yo'qolgan xabarni tiklash oynasi).
export const NO_SHOW_NOTIFY_LOOKBACK_DAYS = 2;

// Tozalash ishining jadvali (cron ifodasi, Asia/Seoul): har 10 daqiqada.
export const BOOKING_CLEANUP_CRON = "*/10 * * * *";

// Admin dashboard: "Next up" ro'yxatida ko'rsatiladigan keyingi bronlar soni.
export const DASHBOARD_NEXT_LIMIT = 3;
