// Xizmat holati: ACTIVE = bron qilish mumkin, PAUSE = vaqtincha yopiq, DELETE = o'chirilgan.
export enum ServiceStatus {
  ACTIVE = "ACTIVE",
  PAUSE = "PAUSE",
  DELETE = "DELETE",
}

// Xizmat kategoriyasi.
export enum ServiceCategory {
  GROOMING = "GROOMING", // 전체 미용: to'liq soch olish
  BATH = "BATH", //         목욕: faqat yuvish
  CARE = "CARE", //         tirnoq, quloq tozalash, tish
}

// Groomer (미용사) holati.
export enum GroomerStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE", // ta'tilda yoki ishdan ketgan: yangi bron qabul qilinmaydi
}
