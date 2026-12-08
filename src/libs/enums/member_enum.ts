// Member turi: oddiy foydalanuvchi, ya'ni uy hayvoni egasi (USER) yoki pet shop egasi/admin (SHOP).
export enum MemberType {
  USER = "USER",
  SHOP = "SHOP",
}

// Member holati: ACTIVE = faol, BLOCK = bloklangan (login qila olmaydi), DELETE = o'chirilgan.
export enum MemberStatus {
  ACTIVE = "ACTIVE",
  BLOCK = "BLOCK",
  DELETE = "DELETE",
}
