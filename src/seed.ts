// SEED SKRIPTI: bazaga boshlang'ich xizmatlar (services), groomerlar va namuna mahsulotlarni (products) yozadi.
// Ishga tushirish: `npm run seed`. Idempotent: qayta ishga tushirilsa dublikat yaratmaydi —
// serviceName / groomerName bo'yicha upsert qiladi (bor bo'lsa yangilaydi, yo'q bo'lsa yaratadi).
// Status (serviceStatus / groomerStatus) yozilmaydi: yangi hujjatda default ACTIVE bo'ladi,
// admin PAUSE/INACTIVE qilgan bo'lsa seed uni qayta ACTIVE qilib yubormaydi.
// Mahsulotlar esa FAQAT yo'q bo'lsa yaratiladi: mavjud mahsulotning narxi va stockiga (productLeftCount) tegilmaydi,
// aks holda har `npm run seed` admin o'zgartirgan / sotuvda kamaygan stockni qayta 5 ga qaytarib qo'yardi.

// dotenv .env dagi MONGO_URL ni process.env ga yuklaydi (eng birinchi chaqiriladi).
import dotenv from "dotenv";
dotenv.config();

import mongoose, { Model } from "mongoose";
// strictQuery sozlamasi (libs/config) — seed ham server bilan bir xil query qoidalarida ishlasin.
import "./libs/config";
import { isDeepStrictEqual } from "util";
import ServiceModel from "./schema/Service_model";
import GroomerModel from "./schema/Groomer_model";
import ProductModel from "./schema/Product_model";
import { ProductInput } from "./libs/types/product";
import {
  ProductCollection,
  ProductStatus,
  ProductTarget,
} from "./libs/enums/product_enum";
import { ServiceInput, GroomerInput } from "./libs/types/service";
import { ServiceCategory } from "./libs/enums/service_enum";
import { T } from "./libs/types/common";

// Xizmatlar: narx wonda (butun son), durationMin 30 ga karrali.
const SERVICES: ServiceInput[] = [
  {
    serviceName: "전체 미용 (Full grooming)",
    serviceCategory: ServiceCategory.GROOMING,
    serviceDesc: "Full body haircut with bath, blow-dry, nail trim and ear cleaning.",
    servicePricing: {
      SMALL: { price: 45000, durationMin: 90 },
      MEDIUM: { price: 60000, durationMin: 120 },
      LARGE: { price: 90000, durationMin: 180 },
    },
  },
  {
    serviceName: "위생 미용 (Hygiene trim)",
    serviceCategory: ServiceCategory.GROOMING,
    serviceDesc: "Trim around paws, face and sanitary areas to keep your pet clean.",
    servicePricing: {
      SMALL: { price: 25000, durationMin: 60 },
      MEDIUM: { price: 30000, durationMin: 60 },
      LARGE: { price: 40000, durationMin: 90 },
    },
  },
  {
    serviceName: "목욕 (Bath)",
    serviceCategory: ServiceCategory.BATH,
    serviceDesc: "Gentle shampoo bath with conditioner and full blow-dry.",
    servicePricing: {
      SMALL: { price: 20000, durationMin: 60 },
      MEDIUM: { price: 28000, durationMin: 60 },
      LARGE: { price: 38000, durationMin: 90 },
    },
  },
  {
    serviceName: "발톱·귀 관리 (Nail & ear care)",
    serviceCategory: ServiceCategory.CARE,
    serviceDesc: "Nail clipping, paw pad care and ear cleaning.",
    servicePricing: {
      SMALL: { price: 10000, durationMin: 30 },
      MEDIUM: { price: 12000, durationMin: 30 },
      LARGE: { price: 15000, durationMin: 30 },
    },
  },
];

// Groomerlar: workDays 0 = yakshanba ... 6 = shanba (JS Date.getDay() bilan bir xil).
const GROOMERS: GroomerInput[] = [
  {
    groomerName: "Mina",
    groomerDesc: "Small breeds specialist, 6 years",
    workDays: [2, 3, 4, 5, 6],
    workStart: "10:00",
    workEnd: "19:00",
  },
  {
    groomerName: "Jisoo",
    groomerDesc: "Cat grooming certified",
    workDays: [3, 4, 5, 6, 0],
    workStart: "11:00",
    workEnd: "20:00",
  },
  {
    groomerName: "Hyun",
    groomerDesc: "Large breeds and scissor cuts",
    workDays: [2, 4, 6],
    workStart: "10:00",
    workEnd: "18:00",
  },
];

// Namuna mahsulotlar: narx wonda (butun son), sotuvda (PROCESS), har biridan 5 dona, rasmsiz.
const PRODUCTS: ProductInput[] = [
  {
    productName: "Royal Canin Mini Adult",
    productBrand: "Royal Canin",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.DOG,
    productWeightKg: 2,
    productPrice: 32000,
    productDesc: "Dry food for small adult dogs (1-10 kg), 10 months to 8 years.",
    productStatus: ProductStatus.PROCESS,
    productLeftCount: 5,
    productImages: [],
  },
  {
    productName: "ANF Holistic Adult Lamb & Rice",
    productBrand: "ANF",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.DOG,
    productWeightKg: 6,
    productPrice: 58000,
    productDesc: "Holistic dry food with lamb and rice for adult dogs of all breeds.",
    productStatus: ProductStatus.PROCESS,
    productLeftCount: 5,
    productImages: [],
  },
  {
    productName: "Kong Classic Toy (M)",
    productBrand: "Kong",
    productCollection: ProductCollection.TOY,
    productTarget: ProductTarget.DOG,
    productPrice: 15000,
    productDesc: "Durable rubber chew toy, can be stuffed with treats.",
    productStatus: ProductStatus.PROCESS,
    productLeftCount: 5,
    productImages: [],
  },
  {
    productName: "Hypoallergenic Pet Shampoo 500ml",
    productBrand: "Forcans",
    productCollection: ProductCollection.CARE,
    productTarget: ProductTarget.ALL,
    productPrice: 12000,
    productDesc: "Mild hypoallergenic shampoo for dogs and cats with sensitive skin.",
    productStatus: ProductStatus.PROCESS,
    productLeftCount: 5,
    productImages: [],
  },
];

// Natija hisobi: yaratildi / yangilandi / o'zgarishsiz.
interface SeedCount {
  created: number;
  updated: number;
  unchanged: number;
}

// Bazadagi hujjat seed qiymatlari bilan bir xilmi? (faqat seed yozadigan maydonlar solishtiriladi)
const isSameAsSeed = (existing: T, seed: T): boolean =>
  Object.keys(seed).every((key) => isDeepStrictEqual(existing[key], seed[key]));

// Bitta hujjatni upsert qiladi va hisobni yangilaydi:
// yo'q bo'lsa yaratadi, farq bo'lsa yangilaydi, bir xil bo'lsa tegmaydi
// (shunda updatedAt behuda o'zgarmaydi va "updated" soni haqiqiy o'zgarishni ko'rsatadi).
async function upsertOne(
  model: Model<any>,
  filter: T,
  seed: T,
  count: SeedCount,
): Promise<void> {
  const existing = await model.findOne(filter).lean<T>().exec();
  if (!existing) {
    await model.create(seed);
    count.created++;
  } else if (isSameAsSeed(existing, seed)) {
    count.unchanged++;
  } else {
    await model
      .updateOne({ _id: existing._id }, { $set: seed }, { runValidators: true })
      .exec();
    count.updated++;
  }
}

// Xizmatlarni serviceName bo'yicha upsert qiladi. durationMin 30 ga karrali bo'lmasa skript to'xtaydi.
async function seedServices(): Promise<SeedCount> {
  const count: SeedCount = { created: 0, updated: 0, unchanged: 0 };
  for (const service of SERVICES) {
    for (const [size, option] of Object.entries(service.servicePricing)) {
      if (option.durationMin % 30 !== 0 || !Number.isInteger(option.price))
        throw new Error(`Invalid pricing: ${service.serviceName} ${size}`);
    }

    await upsertOne(
      ServiceModel,
      { serviceName: service.serviceName },
      service,
      count,
    );
  }
  return count;
}

// Groomerlarni groomerName bo'yicha upsert qiladi.
async function seedGroomers(): Promise<SeedCount> {
  const count: SeedCount = { created: 0, updated: 0, unchanged: 0 };
  for (const groomer of GROOMERS) {
    await upsertOne(
      GroomerModel,
      { groomerName: groomer.groomerName },
      groomer,
      count,
    );
  }
  return count;
}

// Mahsulotlarni FAQAT yo'q bo'lsa yaratadi ({ productName, productWeightKg } — unique index bilan bir xil kalit).
// Bor mahsulotga tegilmaydi (narx va stock admin / sotuv tomonidan boshqariladi) -> "unchanged".
async function seedProducts(): Promise<SeedCount> {
  const count: SeedCount = { created: 0, updated: 0, unchanged: 0 };
  for (const product of PRODUCTS) {
    const exists = await ProductModel.exists({
      productName: product.productName,
      productWeightKg: product.productWeightKg ?? null,
    }).exec();
    if (exists) {
      count.unchanged++;
    } else {
      await ProductModel.create(product);
      count.created++;
    }
  }
  return count;
}

// Asosiy funksiya: ulanadi -> seed qiladi -> natijani chiqaradi -> ulanishni yopadi.
// Xato bo'lsa exit code 1 bilan tugaydi.
async function main() {
  await mongoose.connect(process.env.MONGO_URL as string, {});
  console.log("MongoDB connection was successful");

  try {
    const services = await seedServices();
    const groomers = await seedGroomers();
    const products = await seedProducts();
    console.log(
      `Services -> created: ${services.created}, updated: ${services.updated}, unchanged: ${services.unchanged}`,
    );
    console.log(
      `Groomers -> created: ${groomers.created}, updated: ${groomers.updated}, unchanged: ${groomers.unchanged}`,
    );
    console.log(
      `Products -> created: ${products.created}, unchanged (already exists, not touched): ${products.unchanged}`,
    );
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB connection closed");
  }
}

main().catch((err) => {
  console.error("ERROR on seed:", err);
  process.exit(1);
});
