// GROOMER SCHEMA: "groomers" collection. Do'kondagi 미용사 (groomer)lar va ularning ish jadvali.
// Groomer login qilmaydi, uni admin (SHOP) boshqaradi. Shuning uchun Member emas, alohida collection.
import mongoose, { Schema } from "mongoose";
import { GroomerStatus } from "../libs/enums/service_enum";

const groomerSchema = new Schema(
  {
    groomerStatus: {
      type: String,
      enum: GroomerStatus,
      default: GroomerStatus.ACTIVE,
    },

    groomerName: {
      type: String,
      required: true,
    },

    groomerImage: {
      type: String,
    },

    // Qisqa tanishtiruv: "Mushuklar bilan 5 yillik tajriba".
    groomerDesc: {
      type: String,
    },

    // Ish kunlari: 0 = yakshanba, 1 = dushanba ... 6 = shanba (JS Date.getDay() bilan bir xil).
    workDays: {
      type: [Number],
      default: [2, 3, 4, 5, 6], // seshanba-shanba (Koreyada ko'p salonlar dushanba yopiq)
    },

    // Ish vaqti "HH:mm" formatida, Koreya vaqti bo'yicha.
    workStart: {
      type: String,
      default: "10:00",
      match: /^([01]\d|2[0-3]):(00|30)$/,
    },
    workEnd: {
      type: String,
      default: "19:00",
      match: /^([01]\d|2[0-3]):(00|30)$/,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Groomer", groomerSchema);
