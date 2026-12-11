// SINOV MA'LUMOTLARINI TOZALASH SKRIPTI.
// Ishga tushirish:
//   npm run reset:test            -> DRY RUN: nima o'chirilishini sanab ko'rsatadi, hech narsani o'chirmaydi
//   npm run reset:test -- --yes   -> haqiqatan o'chiradi
//   npm run reset:test -- --yes --skip-prefix pftest   -> shu prefiksli user'larga tegmaydi (bir necha marta berish
//                                    yoki vergul bilan yozish mumkin: --skip-prefix pftest,svc). Noma'lum prefiks -> xato, hech narsa o'chmaydi.
//
// FAQAT sinovlarda yaratilgan USER member'lar o'chiriladi: nick'i sinov prefiksi + raqamlar (unix vaqt) bo'lganlar,
// masalan "bkA1796734141" yoki "pftest1796969733". Ular bilan birga ularning pets, bookings, bookingSlots, views, notifications, orders/orderItems yozuvlari ham o'chadi.
// Sinov admin'i ham o'chadi: FAQAT nick'i aynan "pawfect_admin" bo'lgan SHOP (va uning admin session'lari).
// services, groomers, boshqa SHOP member (haqiqiy admin), products, demo a'zolar (seed:demo) va boshqa (haqiqiy) userlarga TEGILMAYDI.
// Oxirida uploads/ ichidagi hech bir hujjatga bog'lanmagan rasmlar ko'rsatiladi (o'chirilmaydi).
//
// Mongoose modellari emas, xom collection'lar ishlatiladi: model import qilinsa autoIndex fonda index qura boshlaydi,
// tozalash paytida bunga ehtiyoj yo'q.

// dotenv .env dagi MONGO_URL ni process.env ga yuklaydi (eng birinchi chaqiriladi).
import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { DEMO_MEMBER_NICKS } from "./demoData";

// Sinov user'larining nick prefikslari (bazadan tekshirib olingan). Prefiksdan keyin faqat raqamlar bo'lishi shart,
// shunda "svcMaster" kabi haqiqiy nick tasodifan tushib qolmaydi.
// "pftest" — frontend (React) sinovlari yaratadigan user'lar, masalan "pftest1796969733".
const TEST_NICK_PREFIXES = ["petA", "petB", "svc", "bkA", "bkB", "pftest"];

// --skip-prefix qiymatlarini yig'adi: "--skip-prefix pftest", "--skip-prefix=pftest" va "pftest,svc" ko'rinishlari.
// Ro'yxatda bo'lmagan prefiks berilsa (masalan xato yozilgan) skript to'xtaydi — tasodifan hamma narsa o'chib ketmasin.
function parseSkipPrefixes(argv: string[]): string[] {
  const values: string[] = [];
  argv.forEach((arg, index) => {
    if (arg === "--skip-prefix") {
      const next = argv[index + 1];
      if (!next || next.startsWith("--")) throw new Error("--skip-prefix needs a value, e.g. --skip-prefix pftest");
      values.push(next);
    } else if (arg.startsWith("--skip-prefix=")) values.push(arg.slice("--skip-prefix=".length));
  });
  const prefixes = values.flatMap((value) => value.split(",")).map((p) => p.trim()).filter(Boolean);
  const unknown = prefixes.filter((p) => !TEST_NICK_PREFIXES.includes(p));
  if (unknown.length)
    throw new Error(`Unknown --skip-prefix: ${unknown.join(", ")} (known: ${TEST_NICK_PREFIXES.join(", ")})`);
  return prefixes;
}

// Parametr xato bo'lsa bazaga ulanmasdan to'xtaydi (exit 1).
let SKIP_PREFIXES: string[] = [];
try {
  SKIP_PREFIXES = parseSkipPrefixes(process.argv);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
const ACTIVE_PREFIXES = TEST_NICK_PREFIXES.filter((p) => !SKIP_PREFIXES.includes(p));
// Hamma prefiks o'tkazib yuborilsa — hech bir nick'ga mos kelmaydigan regex.
const TEST_NICK_REGEX = ACTIVE_PREFIXES.length
  ? new RegExp(`^(${ACTIVE_PREFIXES.join("|")})\\d+$`)
  : /$^/;
// Sinovlarda yaratilgan admin (SHOP) — faqat shu aniq nick. Haqiqiy admin boshqa nick bilan yaratiladi.
const TEST_SHOP_NICK = "pawfect_admin";

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

// uploads/ ichidagi barcha fayllar, "uploads/pets/x.jpg" ko'rinishida (bazadagi yo'llar bilan bir xil format).
function listUploadFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const result: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listUploadFiles(fullPath));
    else
      result.push(
        path.relative(process.cwd(), fullPath).split(path.sep).join("/"),
      );
  }
  return result;
}

// Bazadagi rasm yo'lini solishtirish uchun bir xil ko'rinishga keltiradi ("\\" -> "/", boshidagi "./" va "/" olib tashlanadi).
const normalizeImagePath = (value: any): string =>
  String(value).replace(/\\/g, "/").replace(/^\.?\//, "");

async function main() {
  const isConfirmed = process.argv.includes("--yes");

  await mongoose.connect(process.env.MONGO_URL as string, {});
  const db = mongoose.connection.db;
  console.log(`MongoDB: "${db.databaseName}"`);
  console.log(isConfirmed ? "MODE: DELETE (--yes)" : "MODE: DRY RUN (o'chirish uchun: npm run reset:test -- --yes)");
  console.log(`Prefikslar: ${ACTIVE_PREFIXES.join(", ") || "-"}${SKIP_PREFIXES.length ? `   (o'tkazib yuborildi: ${SKIP_PREFIXES.join(", ")})` : ""}\n`);

  try {
    // 1) Sinov member'lari: USER va nick sinov prefiksi + raqamlar, yoki aynan TEST_SHOP_NICK nick'li SHOP.
    // Demo a'zolar (npm run seed:demo, DEMO_MEMBER_NICKS) hech qachon o'chirilmaydi.
    const members = await db
      .collection("members")
      .find(
        {
          $or: [
            {
              memberType: "USER",
              memberNick: { $regex: TEST_NICK_REGEX, $nin: DEMO_MEMBER_NICKS },
            },
            { memberType: "SHOP", memberNick: TEST_SHOP_NICK },
          ],
        },
        { projection: { memberNick: 1, memberType: 1, memberImage: 1 } },
      )
      .toArray();
    const memberIds = members.map((member) => member._id);

    // 2) Ularga bog'liq yozuvlar.
    const pets = await db
      .collection("pets")
      .find({ ownerId: { $in: memberIds } }, { projection: { _id: 1 } })
      .toArray();
    const petIds = pets.map((pet) => pet._id);

    const bookings = await db
      .collection("bookings")
      .find(
        { $or: [{ memberId: { $in: memberIds } }, { petId: { $in: petIds } }] },
        { projection: { _id: 1 } },
      )
      .toArray();
    const bookingIds = bookings.map((booking) => booking._id);

    const orders = await db
      .collection("orders")
      .find({ memberId: { $in: memberIds } }, { projection: { _id: 1 } })
      .toArray();
    const orderIds = orders.map((order) => order._id);

    // O'chiriladigan to'plam: [collection, filter]. Tartib: avval bog'liq yozuvlar, oxirida member'lar.
    const plan: [string, object][] = [
      ["orderItems", { orderId: { $in: orderIds } }],
      ["orders", { _id: { $in: orderIds } }],
      ["views", { memberId: { $in: memberIds } }],
      ["notifications", { memberId: { $in: memberIds } }],
      [
        "bookingSlots",
        { $or: [{ bookingId: { $in: bookingIds } }, { petId: { $in: petIds } }] },
      ],
      ["bookings", { _id: { $in: bookingIds } }],
      ["pets", { _id: { $in: petIds } }],
      // Admin session'lari (express-session store): session.member._id ObjectId sifatida saqlanadi.
      ["sessions", { "session.member._id": { $in: memberIds } }],
      ["members", { _id: { $in: memberIds } }],
    ];

    console.log(
      `Sinov member'lari (${members.length}): ${members.map((m) => (m.memberType === "SHOP" ? `${m.memberNick} (SHOP)` : m.memberNick)).join(", ") || "-"}`,
    );
    for (const [collection, filter] of plan) {
      const count = await db.collection(collection).countDocuments(filter);
      console.log(`  ${collection.padEnd(13)} ${count}`);
    }

    // 3) --yes bo'lsa o'chiriladi.
    if (isConfirmed && members.length > 0) {
      console.log("\nO'chirildi:");
      for (const [collection, filter] of plan) {
        const result = await db.collection(collection).deleteMany(filter);
        console.log(`  ${collection.padEnd(13)} ${result.deletedCount}`);
      }
    }

    // 4) Hech bir hujjatga bog'lanmagan rasmlar. Dry run'da sinov member'lari va pet'lari allaqachon o'chirilgandek hisoblanadi
    // (ya'ni "tozalashdan keyin bog'lanmagan bo'ladigan" rasmlar ko'rsatiladi).
    const referenced = new Set<string>();
    const addImages = async (collection: string, field: string, excludeIds: any[]) => {
      const docs = await db
        .collection(collection)
        .find({ _id: { $nin: excludeIds } }, { projection: { [field]: 1 } })
        .toArray();
      for (const doc of docs) {
        const value = doc[field];
        for (const image of Array.isArray(value) ? value : [value]) {
          if (image) referenced.add(normalizeImagePath(image));
        }
      }
    };
    await addImages("members", "memberImage", memberIds);
    await addImages("pets", "petImage", petIds);
    await addImages("products", "productImages", []);
    await addImages("services", "serviceImage", []);
    await addImages("groomers", "groomerImage", []);

    const unreferenced = listUploadFiles(UPLOADS_DIR).filter(
      (file) => !referenced.has(file),
    );
    console.log(`\nuploads/ ichida bog'lanmagan rasmlar (${unreferenced.length}) — o'chirilmaydi:`);
    for (const file of unreferenced) console.log(`  ${file}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("ERROR on reset:test:", err);
  process.exit(1);
});
