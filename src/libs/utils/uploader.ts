import fs from "fs";
import multer from "multer";
import { v4 } from "uuid";
import { Request, RequestHandler, Response } from "express";
import Errors, { HttpCode, Message } from "../Errors";

/** MULTER IMAGE UPLOADER **/

// Ruxsat etilgan rasm turlari (mimetype) va ularga mos kengaytma. Fayl nomi kengaytmasi FAQAT shu yerdan olinadi,
// clientdan kelgan originalname ishlatilmaydi (masalan "hack.html" diskka .html bo'lib yozilmasligi uchun).
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
// Maksimal fayl hajmi (5 MB).
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// multer diskStorage: yuklangan fayl qayerga va qanday nom bilan saqlanishini belgilaydi.
// address = papka nomi ("members" yoki "products").
function getTargetImageStorage(address: any) {
  return multer.diskStorage({
    // Fayl ./uploads/<address> papkasiga saqlanadi. Papka yo'q bo'lsa avtomatik yaratiladi (recursive: true -> bor bo'lsa xato bermaydi).
    destination: function (req, file, cb) {
      fs.mkdirSync(`./uploads/${address}`, { recursive: true });
      cb(null, `./uploads/${address}`);
    },
    // Fayl nomi: tasodifiy uuid + mimetype'ga mos kengaytma (.jpg, .png, .webp). Asl nom/kengaytma ishlatilmaydi.
    // fileFilter faqat IMAGE_EXTENSIONS dagi turlarni o'tkazadi, shuning uchun kengaytma doim topiladi.
    filename: function (req, file, cb) {
      const extension = IMAGE_EXTENSIONS[file.mimetype];
      const random_name = v4() + extension;
      cb(null, random_name);
    },
  });
}


// fileFilter: rasm bo'lmagan fayl kelsa multer'ni Errors bilan to'xtatadi (fayl diskka yozilmaydi).
function imageFileFilter(
  req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) {
  if (Object.prototype.hasOwnProperty.call(IMAGE_EXTENSIONS, file.mimetype))
    cb(null, true);
  else cb(new Errors(HttpCode.BAD_REQUEST, Message.ONLY_IMAGES_ALLOWED));
}

// multer xatosini controller'lardagi { code, message } formatiga o'giradi.
// Bu yerda ushlanmasa, xato Express'ning standart handler'iga tushib 500 + HTML qaytaradi.
// Errors uchun yangi object yaratiladi: multer xato objectiga "storageErrors" qo'shadi, u javobga tushmasligi kerak.
function handleUploadError(err: any, res: Response) {
  console.log("Error, uploader:", err);
  if (err instanceof Errors) {
    const error = new Errors(err.code, err.message);
    return res.status(error.code).json(error);
  }
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    const error = new Errors(HttpCode.BAD_REQUEST, Message.FILE_TOO_LARGE);
    return res.status(error.code).json(error);
  }
  if (err instanceof multer.MulterError) {
    const error = new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
    return res.status(error.code).json(error);
  }
  return res.status(Errors.standard.code).json(Errors.standard);
}

// multer middleware'ini o'raydi: xato bo'lsa 400 JSON qaytaradi, bo'lmasa next() bilan controller'ga o'tadi.
function wrapUpload(upload: RequestHandler): RequestHandler {
  return (req, res, next) => {
    upload(req, res, (err: any) => {
      if (err) return handleUploadError(err, res);
      next();
    });
  };
}

// makeUploader("members") -> { single, array } qaytaradi. Routerda .single("nom") (1 fayl -> req.file)
// yoki .array("nom", 5) (ko'p fayl -> req.files) bilan ishlatiladi — chaqiruv usuli avvalgidek.
// Faqat jpeg/png/webp va 5 MB gacha; aks holda 400.
const makeUploader = (address: string) => {
  const storage = getTargetImageStorage(address);
  const upload = multer({
    storage: storage,
    fileFilter: imageFileFilter,
    limits: { fileSize: MAX_FILE_SIZE },
  });

  return {
    single: (fieldName: string) => wrapUpload(upload.single(fieldName)),
    array: (fieldName: string, maxCount?: number) =>
      wrapUpload(upload.array(fieldName, maxCount)),
  };
};

export default makeUploader;

// Eski usul (faqat products uchun), hozir makeUploader bilan almashtirilgan.
// const product_storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, "./uploads/products");
//   },
//   filename: function (req, file, cb) {
//     console.log(file);
//     const extension = path.parse(file.originalname).ext;
//     const random_name = v4() + extension;
//     cb(null, random_name);
//   },
// });

// export const uploadProductImage = multer({ storage: product_storage });
