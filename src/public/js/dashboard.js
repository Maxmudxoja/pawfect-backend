// ADMIN DASHBOARD: kartochkalar kirib kelgach (pf.onRise) statistika raqamlari 0 dan yakuniy songacha sanaydi.
// Harakat cheklangan bo'lsa yoki anime.js yo'q bo'lsa — server yozgan yakuniy son o'zgarmay qoladi.
(function () {
  // Bitta raqamni 0 dan data-count gacha sanaydi (data-won bo'lsa "32,000원" formatida).
  function countUp(el) {
    const target = Number(el.dataset.count) || 0;
    const isWon = el.hasAttribute("data-won");
    const render = (value) => {
      const rounded = Math.round(value);
      el.textContent = isWon ? pf.formatWon(rounded) : String(rounded);
    };
    if (!target) return render(0);
    const state = { value: 0 };
    window.anime({
      targets: state,
      value: target,
      duration: 900,
      easing: "easeOutCubic",
      update: () => render(state.value),
      complete: () => render(target),
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!window.anime || pf.reducedMotion()) return;
    const counters = document.querySelectorAll("[data-count]");
    // Kartochkalar suzib chiqayotganda yakuniy son ko'rinib, keyin 0 ga sakramasligi uchun avval 0 qo'yiladi.
    counters.forEach((el) => (el.textContent = el.hasAttribute("data-won") ? pf.formatWon(0) : "0"));
    pf.onRise(() => counters.forEach(countUp));
  });
})();
