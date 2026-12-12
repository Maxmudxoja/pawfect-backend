// BOOKING bilan bog'liq TypeScript interfacelari.
import { ObjectId } from "mongoose";
import { BookingStatus } from "../enums/booking_enum";
import { PetSize } from "../enums/pet_enum";
import { BookingScope } from "../enums/booking_enum";

export interface Booking {
  _id: ObjectId;
  memberId: ObjectId;
  petId: ObjectId;
  serviceId: ObjectId;
  groomerId: ObjectId;
  bookingStatus: BookingStatus;
  startAt: Date;
  endAt: Date;
  petSizeAtBooking: PetSize;
  bookingPrice: number;
  bookingDurationMin: number;
  memberRequest?: string;
  groomerNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Clientdan keladigan bron so'rovi. Narx, davomiylik va endAt bu yerda YO'Q:
// ularni server Service va Pet'dan o'zi hisoblaydi.
export interface BookingInput {
  petId: string;
  serviceId: string;
  groomerId: string;
  startAt: string; // ISO sana, masalan "2026-12-12T10:00:00+09:00"
  memberRequest?: string;
}

// Bo'sh vaqtlarni so'rash: "shu xizmat, shu pet uchun, shu kuni qaysi soatlar bo'sh?"
export interface AvailabilityInquiry {
  serviceId: string;
  petId: string;
  date: string; // "2026-12-12"
  groomerId?: string; // berilmasa, hamma groomerlar bo'yicha
}

// Status o'zgartirish so'rovi (admin yoki egasi).
export interface BookingStatusInput {
  bookingId: string;
  bookingStatus: BookingStatus;
  groomerNote?: string;
}

// GET /booking/availability javobidagi bitta bo'sh vaqt. Vaqtlar Koreya vaqtida, "+09:00" bilan.
export interface AvailableSlot {
  groomerId: string;
  groomerName: string;
  startAt: string; // "2026-12-12T10:00:00+09:00"
  endAt: string;
}

// GET /booking/my query'si: sahifalash va ixtiyoriy filtr — bookingStatus YOKI scope (ikkalasi birga emas).
export interface BookingInquiry {
  page: number;
  limit: number;
  bookingStatus?: BookingStatus;
  scope?: BookingScope;
}

/** ADMIN: kunlik grooming jadvali (views/schedule.ejs uchun tayyor ko'rinish) */

// Jadval ustuni: groomer. isWorking = false bo'lsa groomer shu kuni ishlamaydi yoki INACTIVE,
// lekin unda shu kungi bron bor — bron yashirin qolmasligi uchun ustun baribir ko'rsatiladi.
export interface ScheduleGroomer {
  _id: string;
  groomerName: string;
  workStart: string;
  workEnd: string;
  isWorking: boolean;
  column: number; // 0 dan boshlab
}

// Pet kartochkasi modali uchun ma'lumot (groomer ish boshlashdan oldin ko'radi).
export interface SchedulePetInfo {
  petName: string;
  petSpecies: string;
  petBreed?: string;
  petWeightKg?: number;
  petCareNotes: string;
  petAllergies: string[];
  petVaccinations: { vaccineName: string; vaccinatedAt: string; nextDueAt?: string }[];
}

// Jadvaldagi bitta bron kartochkasi. rowStart / rowSpan — 30 daqiqalik qatorlar bo'yicha joylashuv,
// lane / laneCount — bir groomer ustunida vaqti kesishgan kartochkalar (masalan CANCELLED + yangi bron) yonma-yon turishi uchun.
export interface ScheduleCard {
  bookingId: string;
  bookingStatus: BookingStatus;
  groomerId: string;
  column: number;
  rowStart: number;
  rowSpan: number;
  lane: number;
  laneCount: number;
  timeLabel: string; // "10:00–11:30"
  petName: string;
  petSpecies: string;
  petSize: PetSize;
  serviceName: string;
  memberNick: string;
  memberPhone: string;
  memberRequest?: string;
  groomerNote?: string;
  bookingPrice: number;
  actions: BookingStatus[]; // admin shu kartochkada bosishi mumkin bo'lgan status tugmalari
  pet: SchedulePetInfo;
}

// Kun statistikasi (dashboard bilan bir xil mantiq): total = faol bronlar (BOOKED + CHECKED_IN + DONE),
// pending = kutilayotgan (BOOKED), inProgress = jarayonda (CHECKED_IN), done = tugagan (DONE),
// cancelled = CANCELLED + NO_SHOW (total'ga kirmaydi). revenue — faol bronlar narxi yig'indisi (wonda).
export interface ScheduleStats {
  total: number;
  pending: number;
  inProgress: number;
  done: number;
  cancelled: number;
  revenue: number;
}

export interface DaySchedule {
  date: string; // "YYYY-MM-DD" (KST)
  weekday: number;
  today: string;
  prevDate: string;
  nextDate: string;
  rows: string[]; // ["10:00", "10:30", ...]
  groomers: ScheduleGroomer[];
  offHours: boolean[][]; // [column][row] — groomer ishlamaydigan katak
  cards: ScheduleCard[];
  stats: ScheduleStats;
}

/** ADMIN DASHBOARD (views/dashboard.ejs) — faqat o'qish uchun yig'ma ma'lumot, "bugun" = KST sanasi. */

// Bugungi bronlar: todayBookings = BOOKED + CHECKED_IN + DONE (CANCELLED / NO_SHOW sanalmaydi),
// expectedRevenue — shu bronlar narxi yig'indisi (wonda). byGroomer — groomerId -> bugungi faol bronlar soni.
export interface DashboardSummary {
  date: string;
  todayBookings: number;
  inProgress: number; // CHECKED_IN
  done: number; // DONE
  expectedRevenue: number;
  byGroomer: Record<string, number>;
}

// "Next up" ro'yxatidagi bron: hozirdan keyingi BOOKED. isToday = false bo'lsa sanasi ham ko'rsatiladi.
export interface NextBooking {
  bookingId: string;
  date: string; // "YYYY-MM-DD" (KST)
  time: string; // "HH:mm" (KST)
  isToday: boolean;
  petName: string;
  petSpecies: string;
  petSize: PetSize;
  serviceName: string;
  groomerName: string;
}
