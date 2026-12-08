// BOOKING bilan bog'liq TypeScript interfacelari.
import { ObjectId } from "mongoose";
import { BookingStatus } from "../enums/booking_enum";
import { PetSize } from "../enums/pet_enum";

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

// GET /booking/my query'si: sahifalash va ixtiyoriy status filtri.
export interface BookingInquiry {
  page: number;
  limit: number;
  bookingStatus?: BookingStatus;
}
