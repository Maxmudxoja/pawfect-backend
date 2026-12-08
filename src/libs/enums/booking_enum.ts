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
