// SERVICE SCHEMA: "services" collection. Do'kon ko'rsatadigan xizmatlar (grooming, cho'miltirish, tirnoq olish).
// Muhim farq: narx va davomiylik hayvonning o'lchamiga qarab har xil.
import mongoose, { Schema } from "mongoose";
import { ServiceCategory, ServiceStatus } from "../libs/enums/service_enum";

// Bitta o'lcham uchun narx va davomiylik.
const sizeOptionSchema = new Schema(
  {
    price: { type: Number, required: true, min: 0 }, // wonda
    durationMin: { type: Number, required: true, min: 30 }, // daqiqada, 30 ga karrali bo'lishi kerak
  },
  { _id: false },
);

const serviceSchema = new Schema(
  {
    serviceStatus: {
      type: String,
      enum: ServiceStatus,
      default: ServiceStatus.ACTIVE,
    },

    serviceCategory: {
      type: String,
      enum: ServiceCategory,
      required: true,
    },

    serviceName: {
      type: String,
      required: true,
      unique: true,
    },

    serviceDesc: {
      type: String,
    },

    serviceImage: {
      type: String,
    },

    // O'lcham bo'yicha narx va davomiylik. Misol (전체 미용):
    // SMALL  { price: 45000, durationMin: 90 }
    // MEDIUM { price: 60000, durationMin: 120 }
    // LARGE  { price: 90000, durationMin: 180 }
    servicePricing: {
      SMALL: { type: sizeOptionSchema, required: true },
      MEDIUM: { type: sizeOptionSchema, required: true },
      LARGE: { type: sizeOptionSchema, required: true },
    },
  },
  { timestamps: true },
);

export default mongoose.model("Service", serviceSchema);
