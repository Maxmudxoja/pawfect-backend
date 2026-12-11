// KOREYA VAQTI (KST, UTC+09:00, yozgi vaqt yo'q) yordamchilari.
// Server UTC'da yoki boshqa mintaqada ishlashi mumkin, shuning uchun hech qayerda server'ning
// mahalliy vaqtiga (getHours, getDay, setHours ...) tayanilmaydi: hammasi "+09:00" yoki getUTC* orqali.

// Avtomatik ishlar (node-cron) shu vaqt zonasida ishlaydi.
export const KST_TIMEZONE = "Asia/Seoul";

export const MINUTE_MS = 60 * 1000;
export const DAY_MS = 24 * 60 * MINUTE_MS;
const KST_OFFSET_MS = 9 * 60 * MINUTE_MS;

// "YYYY-MM-DD" formatidagi haqiqiy sanami? ("2026-02-30" kabi mavjud bo'lmagan sanalar rad etiladi.)
export const isValidDateString = (date: any): boolean => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return (
    !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
  );
};

// "HH:mm" -> kun boshidan daqiqalar ("10:30" -> 630).
export const hhmmToMinutes = (hhmm: string): number => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

// Daqiqalar -> "HH:mm" (630 -> "10:30").
export const minutesToHhmm = (minutes: number): string => {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
};

// Koreya vaqtidagi sana + kun boshidan daqiqalar -> Date. Aniq "+09:00" bilan quriladi.
export const kstDate = (date: string, minutes: number): Date =>
  new Date(`${date}T${minutesToHhmm(minutes)}:00+09:00`);

// Sananing hafta kuni (0 = yakshanba ... 6 = shanba). Kalendar sanasining hafta kuni mintaqaga bog'liq emas,
// shuning uchun kun o'rtasi (12:00 UTC) olinadi — server qaysi mintaqada bo'lmasin natija bir xil.
export const weekdayOf = (date: string): number =>
  new Date(`${date}T12:00:00Z`).getUTCDay();

// Date -> Koreya vaqtidagi { sana "YYYY-MM-DD", kun boshidan daqiqalar }.
export const toKstParts = (value: Date): { date: string; minutes: number } => {
  const shifted = new Date(value.getTime() + KST_OFFSET_MS);
  return {
    date: shifted.toISOString().slice(0, 10),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
};

// Date -> "2026-12-12T10:00:00+09:00" (clientga qaytariladigan ko'rinish).
export const formatKst = (value: Date): string => {
  const parts = toKstParts(value);
  return `${parts.date}T${minutesToHhmm(parts.minutes)}:00+09:00`;
};

// "YYYY-MM-DD" ga `days` kun qo'shadi.
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

// Hozir Koreyada qaysi sana.
export const todayKst = (): string => toKstParts(new Date()).date;
