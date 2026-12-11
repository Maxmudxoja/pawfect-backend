// AVTOMATIK ISHLARNI QO'LDA BIR MARTA ISHGA TUSHIRISH (sinov uchun). Cron'ni ishga tushirmaydi.
// Ishga tushirish:
//   npm run jobs:run              -> barcha ishlar
//   npm run jobs:run -- cleanup   -> faqat bron tozalash ishi
// Har bir ish natijasi (nechta yozuv o'zgargani) terminalga chiqadi.

// dotenv .env dagi MONGO_URL ni process.env ga yuklaydi (eng birinchi chaqiriladi).
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import { JOBS } from "../jobs";

type JobName = keyof typeof JOBS;

async function main() {
  const requested = process.argv[2] ?? "all";
  const names = (requested === "all" ? Object.keys(JOBS) : [requested]) as JobName[];
  for (const name of names) {
    if (!(name in JOBS)) {
      console.error(`Noma'lum ish: "${name}". Mavjudlari: all, ${Object.keys(JOBS).join(", ")}`);
      process.exit(1);
    }
  }

  await mongoose.connect(process.env.MONGO_URL as string, {});
  console.log(`MongoDB: "${mongoose.connection.db.databaseName}"`);
  try {
    for (const name of names) {
      const result = await JOBS[name]();
      console.log(`${name}:`, result);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("ERROR on jobs:run:", err);
  process.exit(1);
});
