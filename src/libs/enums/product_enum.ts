// Mahsulot holati: PAUSE = sotuvda emas (default), PROCESS = sotuvda (SPA'da faqat shular ko'rinadi), DELETE = o'chirilgan.
export enum ProductStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  DELETE = "DELETE",
}

// Mahsulot kategoriyasi (do'kon bo'limlari).
export enum ProductCollection {
  FOOD = "FOOD", //        사료: asosiy ozuqa
  SNACK = "SNACK", //      간식: shirinlik/mukofot
  TOY = "TOY", //          장난감
  CARE = "CARE", //        shampun, tish pastasi, vitamin
  ACCESSORY = "ACCESSORY", // bo'yinbog', kiyim, idish, to'shak
}

// Mahsulot kimga mo'ljallangan. Filter uchun: "faqat mushuklar uchun" va h.k.
export enum ProductTarget {
  DOG = "DOG",
  CAT = "CAT",
  ALL = "ALL",
}

// GET /product/all: standart sahifa hajmi, maksimal limit va qidiruv matnining maksimal uzunligi.
export const PRODUCT_LIST_DEFAULT_LIMIT = 8;
export const PRODUCT_LIST_MAX_LIMIT = 50;
export const PRODUCT_SEARCH_MAX_LENGTH = 50;

// Kam qolgan mahsulot: productLeftCount shu sondan oshmasa admin dashboard'da va mahsulotlar sahifasida ogohlantiriladi.
export const LOW_STOCK_THRESHOLD = 3;
// Dashboard'dagi "Low stock" ro'yxatining maksimal uzunligi.
export const LOW_STOCK_LIST_LIMIT = 8;

// GET /product/all: saralash mumkin bo'lgan maydonlar (birinchisi — standart).
// productPrice o'suvchi (arzondan qimmatga), qolganlari kamayuvchi (yangisi / ko'p ko'rilgani tepada).
export const PRODUCT_SORT_FIELDS = [
  "createdAt",
  "productPrice",
  "productViews",
] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];
