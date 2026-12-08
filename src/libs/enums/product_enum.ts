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
