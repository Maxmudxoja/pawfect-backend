// PRODUCT SCHEMA: "products" collection. Pet shop'dagi har bir mahsulot (ozuqa, o'yinchoq, aksessuar...).
import mongoose, { Schema } from "mongoose";
import {
  ProductCollection,
  ProductStatus,
  ProductTarget,
} from "../libs/enums/product_enum";

const productSchema = new Schema(
  {
    // Yangi mahsulot PAUSE (sotuvda emas) bo'ladi, admin PROCESS qilsa SPA'da ko'rinadi.
    productStatus: {
      type: String,
      enum: ProductStatus,
      default: ProductStatus.PAUSE,
    },

    // Kategoriya majburiy (FOOD, SNACK, TOY, CARE, ACCESSORY).
    productCollection: {
      type: String,
      enum: ProductCollection,
      required: true,
    },

    // Kimga: it, mushuk yoki ikkalasiga. Default ALL.
    productTarget: {
      type: String,
      enum: ProductTarget,
      default: ProductTarget.ALL,
    },

    productName: {
      type: String,
      required: true,
    },

    // Brend (masalan Royal Canin, ANF). Qidiruv va filter uchun.
    productBrand: {
      type: String,
    },

    // Narx wonda, butun son (Koreyada tiyin yo'q).
    productPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Omborda qolgan soni. Buyurtmada atomik kamayadi, 0 dan pastga tushmaydi.
    productLeftCount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Qadoq og'irligi kilogrammda (ozuqa uchun: 2kg, 6kg). O'yinchoq uchun bo'sh qolishi mumkin.
    productWeightKg: {
      type: Number,
    },

    productDesc: {
      type: String,
    },

    // Rasm yo'llari massivi (admin 5 tagacha yuklay oladi).
    productImages: {
      type: [String],
      default: [],
    },

    // Ko'rishlar soni: login bo'lgan user mahsulotni birinchi marta ochganda +1.
    productViews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

// Bir xil nom + og'irlikdagi mahsulotni ikki marta yaratib bo'lmaydi (6kg va 2kg alohida mahsulot).
productSchema.index({ productName: 1, productWeightKg: 1 }, { unique: true });

export default mongoose.model("Product", productSchema);
