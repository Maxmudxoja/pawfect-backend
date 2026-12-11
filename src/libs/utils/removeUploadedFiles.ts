// YUKLANGAN FAYLLARNI TOZALASH: multer faylni controller'dan OLDIN diskka yozadi. Agar keyin so'rov xato bilan tugasa
// (validatsiya, band nick, topilmagan id ...), bazaga yozilmagan fayl uploads/ da yetim bo'lib qolmasligi uchun
// controller'ning catch blokida removeUploadedFiles chaqiriladi. Rasm almashtirilganda eskisi removeReplacedUpload bilan o'chadi.
import fs from "fs";
import path from "path";
import { Request } from "express";

const UPLOADS_DIR = path.resolve("uploads");

// Faylni fonda o'chiradi; xato bo'lsa (masalan fayl allaqachon yo'q) faqat log qilinadi — so'rov ham, server ham buzilmaydi.
function removeFileSafely(filePath: string): void {
  fs.promises
    .unlink(filePath)
    .catch((err) => console.log("removeFile failed:", filePath, err.message));
}

// req.file (single) va req.files (array yoki fields) dagi barcha fayllarni o'chiradi.
export function removeUploadedFiles(req: Request): void {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  else if (req.files) Object.values(req.files).forEach((list) => files.push(...list));

  for (const file of files) removeFileSafely(file.path);
}

// Rasm yangisiga almashtirilgandan KEYIN eski faylni o'chiradi. Faqat yo'li "uploads/" bilan boshlanadigan va haqiqatan
// uploads papkasi ichida turgan fayl o'chiriladi (default rasmlar, tashqi URL'lar yoki "../" bilan chiqib ketgan yo'llarga tegilmaydi).
// Eski va yangi yo'l bir xil bo'lsa hech narsa qilinmaydi.
export function removeReplacedUpload(
  oldPath: string | null | undefined,
  newPath: string | null | undefined,
): void {
  if (!oldPath || !newPath) return;
  const oldNormalized = oldPath.replace(/\\/g, "/");
  if (oldNormalized === newPath.replace(/\\/g, "/")) return;
  if (!oldNormalized.startsWith("uploads/")) return;

  const absolute = path.resolve(oldNormalized);
  if (!absolute.startsWith(UPLOADS_DIR + path.sep)) return;
  removeFileSafely(absolute);
}
