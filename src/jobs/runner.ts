// ISHLARNI ISHGA TUSHIRUVCHI: har bir ish (job) shu yerdan runExclusive orqali chaqiriladi —
// cron'dan ham, server ishga tushgandagi catch-up'dan ham, `npm run jobs:run` dan ham.
// LOCK faqat SHU server jarayoni ichida: bitta ish tugamaguncha xuddi shu ish qayta boshlanmaydi.
// Bir nechta server (instance) bo'lsa lock ular orasida ishlamaydi -> CRON_ENABLED=true faqat bittasida bo'lishi kerak.
// (Ishlar idempotent va unique index'lar bilan himoyalangan, lekin keraksiz parallel yuklamadan saqlanish uchun.)

const running = new Set<string>();

// Ishni bajaradi va natijasini log qiladi. Xuddi shu ish hali ishlayotgan bo'lsa o'tkazib yuboradi (null qaytaradi).
// Ish ichidagi xato serverni yiqitmaydi: log qilinadi va null qaytadi.
export async function runExclusive<T>(
  name: string,
  job: () => Promise<T>,
  label = "",
): Promise<T | null> {
  if (running.has(name)) {
    console.log(`[job] ${name}${label}: oldingisi hali tugamagan, o'tkazib yuborildi`);
    return null;
  }
  running.add(name);
  const startedAt = Date.now();
  try {
    const result = await job();
    console.log(
      `[job] ${name}${label}: ${Date.now() - startedAt} ms`,
      JSON.stringify(result),
    );
    return result;
  } catch (err) {
    console.error(`[job] ${name}${label}: XATO`, err);
    return null;
  } finally {
    running.delete(name);
  }
}
