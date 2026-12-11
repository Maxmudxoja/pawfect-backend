// PRODUCT CONTROLLER: ham SPA (JSON), ham admin SSR (EJS) uchun mahsulot handler'lari.
import { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { removeUploadedFiles } from "../libs/utils/removeUploadedFiles";
import { toastKeyOf, withToast } from "../libs/utils/adminToast";
import { T } from "../libs/types/common";
import ProductService from "../models/Product.service";
import {
  ProductInput,
  ProductInquiry,
  ProductUpdateInput,
} from "../libs/types/product";
import { AdminRequest, ExtendedRequest } from "../libs/types/member";
import {
  PRODUCT_LIST_DEFAULT_LIMIT,
  PRODUCT_LIST_MAX_LIMIT,
  PRODUCT_SEARCH_MAX_LENGTH,
  PRODUCT_SORT_FIELDS,
  ProductCollection,
  ProductStatus,
  ProductTarget,
} from "../libs/enums/product_enum";
import {
  parseEnumQuery,
  parsePositiveIntQuery,
  parseSearchQuery,
} from "../libs/utils/queryParams";
import { ObjectId } from "mongoose";
const productService = new ProductService();
const productController: T = {};

/**SPA*/

// GET /product/all?page=&limit=&order=&productCollection=&productTarget=&search= -> sotuvdagi mahsulotlar (JSON).
// Parametr berilmasa standart: page 1, limit 8, order createdAt, filtr va qidiruv yo'q (frontend parametrsiz chaqira oladi).
// Noto'g'ri qiymat yuborilsa 400 INVALID_QUERY: page/limit butun son emas yoki chegaradan tashqarida (limit 1..50),
// order ruxsat etilgan maydon emas, productCollection / productTarget enum'da yo'q, search 50 belgidan uzun.
productController.getProducts = async (req: Request, res: Response) => {
  try {
    console.log("getProducts");

    const { page, limit, order, productCollection, productTarget, search } =
      req.query;
    const inquiry: ProductInquiry = {
      order: parseEnumQuery(order, PRODUCT_SORT_FIELDS) ?? PRODUCT_SORT_FIELDS[0],
      page: parsePositiveIntQuery(page, 1),
      limit: parsePositiveIntQuery(
        limit,
        PRODUCT_LIST_DEFAULT_LIMIT,
        PRODUCT_LIST_MAX_LIMIT,
      ),
    };

    const collection = parseEnumQuery(
      productCollection,
      Object.values(ProductCollection),
    );
    if (collection) inquiry.productCollection = collection;
    const target = parseEnumQuery(productTarget, Object.values(ProductTarget));
    if (target) inquiry.productTarget = target;
    const searchText = parseSearchQuery(search, PRODUCT_SEARCH_MAX_LENGTH);
    if (searchText) inquiry.search = searchText;

    const result = await productService.getProducts(inquiry);

    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getProducts ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /product/:id -> URL'dan id ni oladi, retrieveAuth qo'ygan req.member bo'lsa uning _id sini, bo'lmasa null beradi.
productController.getProduct = async (
  req: ExtendedRequest & { params: { id: string } },
  res: Response,
) => {
  try {
    console.log("getProduct");
    const { id } = req.params;
    const memberId: ObjectId | null = req.member?._id ?? null;
    const result = await productService.getProduct(memberId, id);

    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProduct:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

/**SSR*/
// GET /admin/product/all -> barcha mahsulotlarni "products" EJS sahifasiga beradi.
productController.getAllProducts = async (req: Request, res: Response) => {
  try {
    console.log("Get all products");

    const data = await productService.getAllProducts();

    res.render("products", { products: data });
  } catch (err) {
    console.log("Error get all products ", err);
    // Sahifa ochilmadi -> dashboard'ga xato toast bilan qaytariladi.
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.redirect(withToast("/admin", toastKeyOf(message)));
  }
};

// POST /admin/product/create -> rasm bo'lmasa xato. Body WHITELIST qilinadi (pickProductInput): faqat ruxsat etilgan maydonlar,
// narx va soni butun son >= 0, enum'lar tekshiriladi. multer'dan kelgan req.files yo'llari productImages ga yoziladi
// (\\ ni / ga almashtiradi - Windows yo'llari uchun), mahsulot yaratadi va "Product created" toast bilan product/all ga redirect qiladi (xatoda — xato toast bilan).
productController.createNewProduct = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    console.log("Create new product");

    if (!req.files?.length)
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATED_FAILED);

    const data = pickProductInput(req.body, true) as ProductInput;
    data.productImages = req.files?.map((ele) => {
      return ele.path.replace(/\\/g, "/");
    });

    await productService.createNewProduct(data);
    res.redirect(withToast("/admin/product/all", "PRODUCT_CREATED"));
  } catch (err) {
    console.log("Error create new product ", err);
    removeUploadedFiles(req); // so'rov bajarilmadi -> yuklangan rasm(lar) o'chiriladi

    // Xato toast bilan mahsulotlar sahifasiga qaytariladi (faqat o'zimizning Errors xabarlari).
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.redirect(withToast("/admin/product/all", toastKeyOf(message)));
  }
};

// POST /admin/product/:id -> URL'dagi id va WHITELIST qilingan req.body (masalan productStatus) bilan mahsulotni yangilab JSON qaytaradi.
// Noto'g'ri yoki topilmagan id -> 404, noto'g'ri qiymat -> 400.
productController.updateChosenProduct = async (req: Request, res: Response) => {
  try {
    console.log("Update chosen product");

    const id = req.params.id;
    const input = pickProductInput(req.body, false) as ProductUpdateInput;
    const result = await productService.updateChosenProduct(id, input);

    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error update chosen product ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// Admin formasidan kelgan body'dan FAQAT ruxsat etilgan mahsulot maydonlarini oladi va tekshiradi.
// productViews, productImages, _id va boshqa maydonlar kelsa ham tashlanadi (rasmlar faqat multer'dan).
// isCreate = true bo'lsa productName, productCollection, productPrice, productLeftCount majburiy.
// Forma string yuboradi, shuning uchun sonlar Number() bilan o'giriladi. Xato bo'lsa 400 INVALID_PRODUCT_INPUT.
function pickProductInput(body: T, isCreate: boolean): T {
  const source: T = body ?? {};
  const result: T = {};
  const invalid = () =>
    new Errors(HttpCode.BAD_REQUEST, Message.INVALID_PRODUCT_INPUT);
  const has = (key: string) =>
    source[key] !== undefined && source[key] !== null && source[key] !== "";

  // Matn maydonlari.
  for (const key of ["productName", "productBrand", "productDesc"]) {
    if (!has(key)) continue;
    if (typeof source[key] !== "string") throw invalid();
    result[key] = source[key].trim();
  }

  // Enum maydonlari.
  const enums: [string, object][] = [
    ["productStatus", ProductStatus],
    ["productCollection", ProductCollection],
    ["productTarget", ProductTarget],
  ];
  for (const [key, values] of enums) {
    if (!has(key)) continue;
    if (!Object.values(values).includes(source[key])) throw invalid();
    result[key] = source[key];
  }

  // Butun son >= 0: narx (wonda) va ombordagi soni.
  for (const key of ["productPrice", "productLeftCount"]) {
    if (!has(key)) continue;
    const num = Number(source[key]);
    if (!Number.isInteger(num) || num < 0) throw invalid();
    result[key] = num;
  }

  // Og'irlik (kg) ixtiyoriy, musbat son.
  if (has("productWeightKg")) {
    const num = Number(source.productWeightKg);
    if (!Number.isFinite(num) || num <= 0) throw invalid();
    result.productWeightKg = num;
  }

  if (isCreate) {
    const required = [
      "productName",
      "productCollection",
      "productPrice",
      "productLeftCount",
    ];
    if (required.some((key) => result[key] === undefined || result[key] === ""))
      throw invalid();
  }
  return result;
}

export default productController;
