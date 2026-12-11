// Telefon raqamini Koreya ko'rinishida chiqaradi (FAQAT ko'rinish uchun, bazadagi qiymat o'zgarmaydi).
// 11 xonali 010 raqam: "01091211202" -> "010-9121-1202". Boshqa har qanday qiymat o'zgarishsiz qaytadi.
export function formatPhone(value: unknown): string {
  const phone = value === undefined || value === null ? "" : String(value);
  const match = /^(010)(\d{4})(\d{4})$/.exec(phone);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : phone;
}
