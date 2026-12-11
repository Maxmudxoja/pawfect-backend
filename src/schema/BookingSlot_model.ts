// BOOKING SLOT SCHEMA: "bookingSlots" collection. Ikki kishi bir vaqtni bron qilib qo'ymasligining kafolati.
//
// G'oya: har bir bron 30 daqiqalik bo'laklarga bo'linadi va har bo'lak alohida hujjat bo'lib yoziladi.
// Masalan 10:00-11:30 bron = 3 ta slot: 10:00, 10:30, 11:00.
// { groomerId, slotStart } UNIQUE index — MongoDB bir xil groomer + vaqtni ikkinchi marta yozishga ruxsat bermaydi.
// { petId, slotStart } UNIQUE index — xuddi shunday, bitta pet + vaqtni ham (pet bir vaqtda ikki groomerda bo'lolmaydi).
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
    // Qaysi pet uchun. Bitta pet bir vaqtda ikki joyda (ikki groomerda) bo'la olmaydi.
    petId: {
      type: Schema.Types.ObjectId,
      ref: "Pet",
      required: true,
    },
  },
  { timestamps: true, collection: "bookingSlots" },
);

// Groomer qulfi: bitta groomer + vaqt faqat bitta bronga.
bookingSlotSchema.index({ groomerId: 1, slotStart: 1 }, { unique: true });
// Pet qulfi: bitta pet + vaqt faqat bitta bronga (bir pet'ni bir vaqtda ikki groomerga parallel bron qilib bo'lmaydi).
bookingSlotSchema.index({ petId: 1, slotStart: 1 }, { unique: true });

export default mongoose.model("BookingSlot", bookingSlotSchema);
