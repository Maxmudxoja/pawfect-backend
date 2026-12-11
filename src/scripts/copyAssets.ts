// BUILD YORDAMCHISI: `npm run build` da tsc dan KEYIN ishlaydi (kompilyatsiya qilingan holda: node dist/scripts/copyAssets.js).
// tsc faqat .ts fayllarni dist/ ga chiqaradi; app.ts esa EJS sahifalarni (views) va CSS/JS/rasmlarni (public)
// __dirname ga nisbatan qidiradi, shuning uchun ular ham src/ dan dist/ ga nusxalanadi. Yangi kutubxona yo'q — Node'ning fs.cpSync.
// uploads/ nusxalanmaydi: u loyiha ildizida (cwd) turadi, start:prod ham loyiha ildizidan ishga tushiriladi.
import fs from "fs";
import path from "path";

// Shu fayl dist/scripts/ ichida ishlaydi: src/ va dist/ loyiha ildizidan topiladi.
const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");

// Nusxalanadigan papkalar (src/<nom> -> dist/<nom>).
const ASSET_DIRS = ["views", "public"];

// Har papka: eski nusxa o'chiriladi (o'chirilgan fayllar dist/ da qolib ketmasligi uchun), keyin to'liq nusxalanadi.
for (const dir of ASSET_DIRS) {
  const from = path.join(SRC, dir);
  const to = path.join(DIST, dir);
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
  console.info(`[build] ${path.relative(ROOT, from)} -> ${path.relative(ROOT, to)}`);
}
