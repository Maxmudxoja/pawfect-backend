// BOOKING SLOT SCHEMA: "bookingSlots" collection. Ikki kishi bir vaqtni bron qilib qo'ymasligining kafolati.
//
// G'oya: har bir bron 30 daqiqalik bo'laklarga bo'linadi va har bo'lak alohida hujjat bo'lib yoziladi.
// Masalan 10:00-11:30 bron = 3 ta slot: 10:00, 10:30, 11:00.
// { groomerId, slotStart } UNIQUE index — MongoDB bir xil groomer + vaqtni ikkinchi marta yozishga ruxsat bermaydi.
// Ikki so'rov bir millisekundda kelsa ham, bittasi "duplicate key" (E11000) xatosini oladi.
// Shunday qilib "tekshirdim, bo'sh ekan, yozdim" orasidagi poyga (race condition) yo'q bo'ladi.
import mongoose, { Schema } from "mongoose";

const bookingSlotSchema = new Schema(
  {
    groomerId: {
      type: Schema.Types.ObjectId,
      ref: "Groomer",
      required: true,
    },
    slotStart: {
      type: Date,
      required: true,
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true, // bron bekor bo'lganda slotlarni bookingId bo'yicha o'chiramiz
    },
  },
  { timestamps: true, collection: "bookingSlots" },
);

bookingSlotSchema.index({ groomerId: 1, slotStart: 1 }, { unique: true });

export default mongoose.model("BookingSlot", bookingSlotSchema);
