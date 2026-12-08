// YUKLANGAN FAYLLARNI TOZALASH: multer faylni controller'dan OLDIN diskka yozadi. Agar keyin so'rov xato bilan tugasa
// (validatsiya, band nick, topilmagan id ...), bazaga yozilmagan fayl uploads/ da yetim bo'lib qolmasligi uchun
// controller'ning catch blokida shu funksiya chaqiriladi.
import fs from "fs";
import { Request } from "express";

// req.file (single) va req.files (array yoki fields) dagi barcha fayllarni o'chiradi.
// O'chirish fonda bajariladi; xato bo'lsa (masalan fayl allaqachon yo'q) faqat log qilinadi — server yiqilmaydi.
export function removeUploadedFiles(req: Request): void {
  const files: Express.Multer.File[] = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  else if (req.files) Object.values(req.files).forEach((list) => files.push(...list));

  for (const file of files) {
    fs.promises
      .unlink(file.path)
      .catch((err) =>
        console.log("removeUploadedFiles failed:", file.path, err.message),
      );
  }
}
