// KIRISH SAHIFALARI (login qilinmagan /admin, /admin/login, /admin/signup):
// 1) kirish animatsiyasi (anime.js): logo chiziqlardan chiziladi, panja izlari panel bo'ylab yuradi, forma suzib chiqadi;
// 2) parolni ko'rsatish tugmasi; 3) forma tekshiruvi (maydon ostida aniq xato matni); 4) signup rasm preview.
(function () {
  "use strict";

  const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const IMAGE_MAX_BYTES = 5 * 1024 * 1024; // server (uploader.ts) bilan bir xil: 5 MB

  // ---------- 1. Animatsiya ----------
  // html.pf-anim bo'lsa (auth-brand ichidagi skript, faqat harakat cheklanmaganda) elementlar yashirin boshlanadi.
  // anime.js yuklanmagan bo'lsa yoki biror sabab bilan tugamasa — hamma narsa darhol ko'rsatiladi (forma hech qachon yashirin qolmaydi).
  function showEverything() {
    document.documentElement.classList.remove("pf-anim");
  }

  function playIntro() {
    const root = document.documentElement;
    if (!root.classList.contains("pf-anim")) return;
    if (!window.anime || pf.reducedMotion()) return showEverything();

    const safety = setTimeout(showEverything, 3500);
    const shapes = document.querySelectorAll(".pf-logo--draw .pf-logo-mark ellipse, .pf-logo--draw .pf-logo-mark path");
    const word = document.querySelector(".pf-logo--draw .pf-logo-word");

    // Ikkala animatsiya (brend paneli va forma) tugagandagina boshlang'ich (yashirin) CSS olib tashlanadi —
    // aks holda hali boshlanmagan elementlar bir lahza ko'rinib, keyin qayta paydo bo'lardi.
    let pending = 2;
    const finished = () => {
      if (--pending > 0) return;
      clearTimeout(safety);
      root.classList.remove("pf-anim");
      // Faqat vertikal siljish ishlatiladi; tugagach transform tozalanadi — hamma narsa bir chap chiziqda turadi.
      document.querySelectorAll(".pf-reveal, .pf-auth-slogan, .pf-auth-points li").forEach((el) => (el.style.transform = ""));
    };

    anime
      .timeline({ easing: "easeOutQuint", complete: finished })
      .add({
        targets: shapes,
        strokeDashoffset: [anime.setDashoffset, 0],
        duration: 900,
        delay: anime.stagger(110),
        easing: "easeInOutSine",
      })
      .add({ targets: shapes, fillOpacity: [0, 1], strokeWidth: [2.5, 0], duration: 500, easing: "easeOutSine" }, "-=250")
      .add({ targets: word, opacity: [0, 1], duration: 600 }, "-=350")
      .add({ targets: ".pf-auth-slogan", opacity: [0, 1], translateY: [14, 0], duration: 700 }, "-=350")
      .add({ targets: ".pf-auth-points li", opacity: [0, 1], translateY: [10, 0], duration: 600, delay: anime.stagger(90) }, "-=450");

    // Forma tomoni logoni kutmaydi — darhol suzib chiqadi.
    anime({
      targets: ".pf-reveal",
      opacity: [0, 1],
      translateY: [18, 0],
      duration: 800,
      delay: 150,
      easing: "easeOutQuint",
      complete: finished,
    });

    walkPaws();
  }

  // Matn blokiga (logo, shior, ro'yxat) tegib qolgan panja izlari yashiriladi. Yo'l matndan uzoq chizilgan, bu esa
  // tor yoki past ekranlar uchun kafolat. Sahifa ochilganda va oyna o'lchami o'zgarganda tekshiriladi.
  function hidePawsNearText() {
    const inner = document.querySelector(".pf-auth-brand-inner");
    if (!inner) return;
    const gap = 16;
    const blocks = Array.from(inner.children).map((el) => el.getBoundingClientRect());
    document.querySelectorAll(".pf-paw-print").forEach((paw) => {
      paw.classList.remove("is-off");
      const p = paw.getBoundingClientRect();
      const hit = blocks.some(
        (b) => p.right > b.left - gap && p.left < b.right + gap && p.bottom > b.top - gap && p.top < b.bottom + gap,
      );
      paw.classList.toggle("is-off", hit);
    });
  }

  // Panja izlari navbat bilan paydo bo'lib, biroz turib so'nadi — panel bo'ylab yurib o'tgandek. Takrorlanadi.
  // endDelay har izning sikl uzunligini tenglashtiradi, shunda keyingi aylanish hammasi uchun birga boshlanadi.
  function walkPaws() {
    const paws = document.querySelectorAll(".pf-paw-print");
    if (!paws.length) return;
    const step = 260;
    anime({
      targets: paws,
      opacity: [
        { value: [0, 0.3], duration: 420 },
        { value: 0.3, duration: 1100 },
        { value: 0, duration: 800 },
      ],
      delay: anime.stagger(step, { start: 700 }),
      endDelay: (el, i, total) => (total - i) * step + 900,
      easing: "easeOutSine",
      loop: true,
    });
  }

  // ---------- 2. Parolni ko'rsatish ----------
  function bindPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach((button) => {
      const input = document.getElementById(button.dataset.togglePassword);
      if (!input) return;
      button.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        button.setAttribute("aria-pressed", String(show));
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
        button.classList.toggle("is-on", show);
        input.focus();
      });
    });
  }

  // ---------- 3. Rasm tanlash: tur, hajm, preview ----------
  function imageProblem(file) {
    if (!file) return "";
    if (!IMAGE_TYPES.includes(file.type)) return "Please choose a JPEG, PNG or WebP image.";
    if (file.size > IMAGE_MAX_BYTES) return "The image must be 5 MB or smaller.";
    return "";
  }

  function bindImageInputs() {
    document.querySelectorAll("[data-image-input]").forEach((input) => {
      const box = input.parentElement.querySelector(".pf-upload");
      const preview = box && box.querySelector(".pf-upload-preview");
      let objectUrl = null;

      input.addEventListener("change", () => {
        const file = input.files && input.files[0];
        const problem = imageProblem(file);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = null;

        if (!file || problem) {
          if (problem) {
            input.value = "";
            pf.toast(problem, "error");
          }
          pf.setFieldError(input, problem);
          if (preview) preview.hidden = true;
          if (box) box.classList.remove("has-image");
          return;
        }
        pf.setFieldError(input, "");
        objectUrl = URL.createObjectURL(file);
        if (preview) {
          preview.src = objectUrl;
          preview.hidden = false;
        }
        if (box) box.classList.add("has-image");
      });
    });
  }

  // ---------- 4. Forma tekshiruvi ----------
  // Majburiy maydon bo'sh, parollar mos emas yoki rasm noto'g'ri bo'lsa submit to'xtaydi, birinchi xato maydonga fokus.
  function validate(form) {
    pf.clearFieldErrors(form);
    let firstInvalid = null;
    form.querySelectorAll("input[required], input[data-match]").forEach((input) => {
      let message = "";
      const empty = input.type === "file" ? !(input.files && input.files.length) : !input.value.trim();
      if (input.required && empty) message = input.dataset.requiredMessage || "This field is required.";
      else if (input.type === "file") message = imageProblem(input.files[0]);
      else if (input.dataset.match) {
        const other = document.getElementById(input.dataset.match);
        if (other && other.value !== input.value) message = input.dataset.matchMessage || "Values do not match.";
      }
      if (message) {
        pf.setFieldError(input, message);
        if (!firstInvalid) firstInvalid = input;
      }
    });
    if (firstInvalid) {
      // Yashirin file input o'rniga ko'rinadigan maydonga fokus (klaviatura bilan ham ochiladi).
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function bindForms() {
    document.querySelectorAll("form[data-auth-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        if (!validate(form)) event.preventDefault();
      });
      // Foydalanuvchi maydonni tuzata boshlasa xato matni yo'qoladi.
      form.addEventListener("input", (event) => {
        if (event.target.matches("input") && event.target.type !== "file") pf.setFieldError(event.target, "");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindPasswordToggles();
    bindImageInputs();
    bindForms();
    hidePawsNearText();
    playIntro();
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(hidePawsNearText, 150);
    });
  });
  // Shrift (Pretendard) yuklangach matn o'lchami o'zgarishi mumkin — qayta tekshiriladi.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hidePawsNearText);
})();
