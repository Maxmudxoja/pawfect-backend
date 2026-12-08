// BOOKING SCHEMA: "bookings" collection. Bitta grooming bron qilish.
// Bog'lanish: Member (egasi) + Pet + Service + Groomer -> Booking.
import mongoose, { Schema } from "mongoose";
import { BookingStatus } from "../libs/enums/booking_enum";
import { PetSize } from "../libs/enums/pet_enum";

const bookingSchema = new Schema(
  {
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
      index: true,
    },

    petId: {
      type: Schema.Types.ObjectId,
      ref: "Pet",
      required: true,
    },

    serviceId: {
      type: Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    groomerId: {
      type: Schema.Types.ObjectId,
      ref: "Groomer",
      required: true,
    },

    bookingStatus: {
      type: String,
      enum: BookingStatus,
      default: BookingStatus.BOOKED,
    },

    // Boshlanish va tugash vaqti. endAt = startAt + durationMin (server hisoblaydi, clientdan olinmaydi).
    startAt: {
      type: Date,
      required: true,
    },
    endAt: {
      type: Date,
      required: true,
    },

    // "Snapshot" maydonlar: bron paytidagi qiymatlar saqlanadi.
    // Keyin admin narxni o'zgartirsa yoki pet o'sib MEDIUM bo'lsa ham, eski bron o'zgarmaydi
    // (Burak'dagi OrderItem.itemPrice bilan bir xil g'oya).
    petSizeAtBooking: {
      type: String,
      enum: PetSize,
      required: true,
    },
    bookingPrice: {
      type: Number,
      required: true,
    },
    bookingDurationMin: {
      type: Number,
      required: true,
    },

    // Egasining iltimosi: "yuzini kalta qilmang".
    memberRequest: {
      type: String,
    },

    // Xizmatdan keyin groomer yozadigan izoh. DONE paytida pet.petCareNotes ham yangilanadi.
    groomerNote: {
      type: String,
    },
  },
  { timestamps: true, collection: "bookings" },
);

// Admin kunlik jadvalni ko'rishi uchun: "shu groomerning bugungi bronlari" so'rovi tez ishlashi kerak.
bookingSchema.index({ groomerId: 1, startAt: 1 });

export default mongoose.model("Booking", bookingSchema);
