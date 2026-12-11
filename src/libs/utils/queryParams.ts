// QUERY PARAMETRLARI: ro'yxat endpoint'lari uchun umumiy tekshiruvlar.
// Qoida: parametr BERILMASA — standart qiymat (yoki filtr yo'q); noto'g'ri qiymat YUBORILSA — 400 INVALID_QUERY.
// Takrorlangan parametr (?page=1&page=2) massiv bo'lib keladi va noto'g'ri qiymat hisoblanadi.
import Errors, { HttpCode, Message } from "../Errors";

// Butun son 1..max oralig'ida. Berilmasa defaultValue.
export function parsePositiveIntQuery(
  value: unknown,
  defaultValue: number,
  max: number = Number.MAX_SAFE_INTEGER,
): number {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value))
    throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_QUERY);
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 1 || num > max)
    throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_QUERY);
  return num;
}

// Ruxsat etilgan qiymatlardan biri (enum qiymatlari yoki ro'yxat). Berilmasa undefined.
export function parseEnumQuery<E extends string>(
  value: unknown,
  allowed: readonly E[],
): E | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !allowed.includes(value as E))
    throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_QUERY);
  return value as E;
}

// Qidiruv matni: bo'shliqlar kesiladi, bo'sh satr = qidiruv yo'q (undefined), maxLength dan uzun bo'lsa 400.
export function parseSearchQuery(
  value: unknown,
  maxLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string")
    throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_QUERY);
  const text = value.trim();
  if (!text) return undefined;
  if (text.length > maxLength)
    throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_QUERY);
  return text;
}

// Regex maxsus belgilarini escape qiladi: foydalanuvchi matni regex sifatida emas, oddiy matn sifatida qidiriladi.
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
