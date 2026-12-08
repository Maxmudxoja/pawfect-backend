// PET SCHEMA: "pets" collection. Hayvonning "tibbiy kartasi" — loyihaning asosiy farqlovchi qismi.
// Bitta member'da bir nechta pet bo'lishi mumkin (Member 1 -> Pet ko'p).
import mongoose, { Schema } from "mongoose";
import {
  PetGender,
  PetSize,
  PetSpecies,
  PetStatus,
} from "../libs/enums/pet_enum";

// Emlash yozuvi. Alohida collection emas, pet ichida massiv (subdocument) bo'lib saqlanadi,
// chunki emlash doim pet bilan birga o'qiladi va soni kam.
const vaccinationSchema = new Schema(
  {
    // Emlash nomi (masalan: 종합백신 DHPPL, 광견병 rabies).
    vaccineName: { type: String, required: true },
    // Qachon qilingan.
    vaccinatedAt: { type: Date, required: true },
    // Keyingi emlash sanasi. Cron shu sanaga 7 kun qolganda eslatma yuboradi.
    nextDueAt: { type: Date },
  },
  { _id: true },
);

const petSchema = new Schema(
  {
    // Egasi. ref: "Member".
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
      index: true,
    },

    petStatus: {
      type: String,
      enum: PetStatus,
      default: PetStatus.ACTIVE,
    },

    petName: {
      type: String,
      required: true,
    },

    petSpecies: {
      type: String,
      enum: PetSpecies,
      required: true,
    },

    // Zoti (말티즈, 푸들, 코리안숏헤어 ...). Erkin matn.
    petBreed: {
      type: String,
    },

    // O'lcham: grooming narxi va davomiyligini belgilaydi.
    petSize: {
      type: String,
      enum: PetSize,
      required: true,
    },

    petGender: {
      type: String,
      enum: PetGender,
    },

    // Bichilgan/sterilizatsiya qilinganmi (중성화).
    petNeutered: {
      type: Boolean,
      default: false,
    },

    petBirthDate: {
      type: Date,
    },

    // Oxirgi o'lchangan vazn (kg). Vazn tarixi keyingi bosqichda alohida saqlanadi.
    petWeightKg: {
      type: Number,
      min: 0,
    },

    petImage: {
      type: String,
    },

    // Allergiyalar (masalan: "tovuq go'shti"). Do'kon mahsulot tavsiya qilganda shuni hisobga oladi.
    petAllergies: {
      type: [String],
      default: [],
    },

    petVaccinations: {
      type: [vaccinationSchema],
      default: [],
    },

    // Groomer eslatmalari: "tirnoq kesganda tishlaydi", "quloq atrofi sezgir".
    // Faqat SHOP yozadi, egasi o'qiydi. Har tashrifdan keyin yangilanadi.
    petCareNotes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true },
);

export default mongoose.model("Pet", petSchema);
