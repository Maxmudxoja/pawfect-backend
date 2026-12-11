// PAWFECT ADMIN — UMUMIY UI (har sahifada <head> da yuklanadi, window.pf orqali ishlatiladi).
// alert() va confirm() o'rniga: pf.toast(...), await pf.confirm(...). Tugmalarda yuklanish: pf.setLoading(btn, true).
// Hamma matn textContent bilan qo'yiladi — foydalanuvchi yoki server matni HTML sifatida ishlamaydi.
(function () {
  "use strict";

  const TOAST_LIMIT = 4;
  const TOAST_DURATION = 4200;
  const ICONS = { success: "✓", error: "!", info: "i" };

  // Foydalanuvchi harakatni kamaytirishni so'raganmi (OS sozlamasi). JS animatsiyalar shunga qaraydi.
  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // Toast ko'rsatadi. type: success | error | info. Bir vaqtda TOAST_LIMIT tadan ortiq bo'lsa eng eskisi yopiladi.
  function toast(message, type, options) {
    const box = document.getElementById("pf-toasts");
    if (!box || !message) return;
    const kind = ICONS[type] ? type : "success";
    const duration = (options && options.duration) || (kind === "error" ? 6000 : TOAST_DURATION);

    while (box.children.length >= TOAST_LIMIT) box.firstElementChild.remove();

    const item = document.createElement("div");
    item.className = "pf-toast pf-toast--" + kind;
    item.setAttribute("role", kind === "error" ? "alert" : "status");

    const icon = document.createElement("span");
    icon.className = "pf-toast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = ICONS[kind];

    const text = document.createElement("div");
    text.className = "pf-toast-text";
    text.textContent = message;

    const close = document.createElement("button");
    close.type = "button";
    close.className = "pf-toast-close";
    close.setAttribute("aria-label", "Dismiss");
    close.textContent = "×";

    item.append(icon, text, close);
    box.appendChild(item);

    let timer = setTimeout(dismiss, duration);
    // Sichqoncha ustida turganda toast yopilmaydi (o'qib ulgurish uchun).
    item.addEventListener("mouseenter", () => clearTimeout(timer));
    item.addEventListener("mouseleave", () => {
      timer = setTimeout(dismiss, 1800);
    });
    close.addEventListener("click", dismiss);

    function dismiss() {
      clearTimeout(timer);
      if (!item.isConnected) return;
      if (reducedMotion()) return item.remove();
      item.classList.add("is-leaving");
      item.addEventListener("animationend", () => item.remove(), { once: true });
      setTimeout(() => item.remove(), 400); // animationend kelmasa ham
    }
  }

  // Dialog ochiq turganda Tab fokus faqat dialog ichida aylanadi.
  function trapFocus(container, event) {
    const focusable = container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // Dialogni ochadi/yopadi (backdrop elementi: .pf-dialog-backdrop[hidden]). Yopilganda fokus oldingi joyiga qaytadi.
  const dialogState = new WeakMap();
  function openDialog(backdrop, focusTarget) {
    dialogState.set(backdrop, document.activeElement);
    backdrop.hidden = false;
    backdrop.classList.add("is-open");
    document.body.classList.add("pf-no-scroll");
    const target = focusTarget || backdrop.querySelector("[autofocus], input, textarea, button");
    if (target) target.focus();
  }
  function closeDialog(backdrop) {
    backdrop.hidden = true;
    backdrop.classList.remove("is-open");
    if (!document.querySelector(".pf-dialog-backdrop.is-open")) document.body.classList.remove("pf-no-scroll");
    const previous = dialogState.get(backdrop);
    if (previous && previous.focus) previous.focus();
  }

  // Tasdiqlash oynasi (confirm() o'rniga). Promise<boolean>: Confirm -> true; Cancel, Esc, fon -> false.
  function confirmDialog(options) {
    const opts = options || {};
    const backdrop = document.getElementById("pf-confirm");
    // Har sahifa footer orqali ui.ejs ni ulaydi; oyna topilmasa xavfli amal bajarilmaydi (brauzer confirm() ishlatilmaydi).
    if (!backdrop) return Promise.resolve(false);

    const title = backdrop.querySelector("#pf-confirm-title");
    const text = backdrop.querySelector("#pf-confirm-text");
    const ok = backdrop.querySelector("[data-confirm-ok]");
    const cancel = backdrop.querySelector("[data-confirm-cancel]");

    title.textContent = opts.title || "Are you sure?";
    text.textContent = opts.message || "";
    text.hidden = !opts.message;
    ok.textContent = opts.confirmText || "Confirm";
    cancel.textContent = opts.cancelText || "Cancel";
    ok.className = "pf-btn " + (opts.danger ? "pf-btn--danger" : "pf-btn--primary");

    return new Promise((resolve) => {
      function finish(result) {
        ok.removeEventListener("click", onOk);
        cancel.removeEventListener("click", onCancel);
        backdrop.removeEventListener("click", onBackdrop);
        document.removeEventListener("keydown", onKey);
        closeDialog(backdrop);
        resolve(result);
      }
      const onOk = () => finish(true);
      const onCancel = () => finish(false);
      const onBackdrop = (e) => {
        if (e.target === backdrop) finish(false);
      };
      const onKey = (e) => {
        if (e.key === "Escape") finish(false);
        else if (e.key === "Tab") trapFocus(backdrop, e);
      };
      ok.addEventListener("click", onOk);
      cancel.addEventListener("click", onCancel);
      backdrop.addEventListener("click", onBackdrop);
      document.addEventListener("keydown", onKey);
      // Xavfli amalda (o'chirish) fokus Cancel'da turadi — Enter tasodifan tasdiqlab yubormasin.
      openDialog(backdrop, opts.danger ? cancel : ok);
    });
  }

  // Tugma yuklanish holati: spinner, disabled, aria-busy. Ikki marta bosish oldini oladi.
  function setLoading(button, loading) {
    if (!button) return;
    button.classList.toggle("is-loading", !!loading);
    button.disabled = !!loading;
    button.setAttribute("aria-busy", loading ? "true" : "false");
  }

  // Maydon xatosi: .pf-field ga is-invalid, .pf-field-error ga matn, input'ga aria-invalid.
  function setFieldError(input, message) {
    const field = input && input.closest(".pf-field");
    if (!field) return;
    field.classList.toggle("is-invalid", !!message);
    input.setAttribute("aria-invalid", message ? "true" : "false");
    const slot = field.querySelector(".pf-field-error");
    if (slot) slot.textContent = message || "";
  }
  function clearFieldErrors(form) {
    form.querySelectorAll(".pf-field.is-invalid").forEach((field) => {
      field.classList.remove("is-invalid");
      const input = field.querySelector("[aria-invalid]");
      if (input) input.setAttribute("aria-invalid", "false");
    });
  }

  // axios xatosidan foydalanuvchiga ko'rsatiladigan matn (server { code, message } yoki standart matn).
  function errorMessage(err, fallback) {
    const data = err && err.response && err.response.data;
    if (data && typeof data.message === "string") return data.message;
    if (err && !err.response) return "Network error. Please check your connection.";
    return fallback || "Something went wrong. Please try again.";
  }

  // Avatar rasmi yuklanmasa (onerror) yoki juda kichik bo'lsa: rasm yashiriladi, yonidagi bosh harfli doira ko'rsatiladi.
  function avatarFallback(img) {
    if (!img) return;
    img.hidden = true;
    const initial = img.parentElement && img.parentElement.querySelector(".pf-avatar--initial");
    if (initial) initial.hidden = false;
  }

  // Status nomlari (includes/status-pill.ejs dagi bilan bir xil). Noma'lum status — o'zi yoziladi.
  const STATUS_LABELS = {
    BOOKED: "Booked", CHECKED_IN: "In progress", DONE: "Done", CANCELLED: "Cancelled", NO_SHOW: "No-show",
    PROCESS: "On sale", PAUSE: "Paused", DELETE: "Deleted", ACTIVE: "Active", BLOCK: "Blocked",
  };
  function statusLabel(status) {
    return STATUS_LABELS[status] || String(status || "");
  }

  // Mavjud .pf-pill ni yangi statusga o'tkazadi (rang CSS transition bilan silliq almashadi).
  function setPill(pill, status) {
    if (!pill) return;
    pill.className = "pf-pill pf-pill--" + status;
    pill.dataset.status = status;
    pill.textContent = statusLabel(status);
  }

  // 32000 -> "32,000원" (narx wonda, butun son).
  function formatWon(value) {
    return Number(value || 0).toLocaleString("en-US") + "원";
  }

  // Sahifaga kirish animatsiyasi: <body data-rise> bo'lsa .pf-rise elementlari navbat bilan pastdan suzib chiqadi.
  // html.pf-anim (header'dagi inline skript, faqat harakat cheklanmaganda) boshlang'ich yashirin holatni beradi;
  // anime.js bo'lmasa yoki tugamasa — 2.5 soniyadan keyin hammasi baribir ko'rsatiladi. Tugagach callback'lar chaqiriladi.
  const riseCallbacks = [];
  let risen = false;
  function onRise(callback) {
    if (risen) callback();
    else riseCallbacks.push(callback);
  }
  function finishRise() {
    if (risen) return;
    risen = true;
    document.documentElement.classList.remove("pf-anim");
    riseCallbacks.splice(0).forEach((callback) => callback());
  }
  function runRise() {
    const root = document.documentElement;
    // data-rise bo'lmagan sahifalar (masalan auth sahifalari) o'z animatsiyasini o'zi boshqaradi — pf-anim'ga tegilmaydi.
    if (!document.body || !document.body.hasAttribute("data-rise")) return;
    if (!root.classList.contains("pf-anim") || !window.anime || reducedMotion()) return finishRise();
    const items = document.querySelectorAll(".pf-rise");
    if (!items.length) return finishRise();
    setTimeout(finishRise, 2500);
    window.anime({
      targets: items,
      opacity: [0, 1],
      translateY: [14, 0],
      duration: 520,
      delay: window.anime.stagger(70),
      easing: "cubicBezier(0.22, 1, 0.36, 1)",
      complete: () => {
        items.forEach((item) => {
          item.style.transform = "";
          item.style.opacity = "";
        });
        finishRise();
      },
    });
  }

  window.pf = {
    avatarFallback: avatarFallback,
    statusLabel: statusLabel,
    setPill: setPill,
    formatWon: formatWon,
    onRise: onRise,
    toast: toast,
    confirm: confirmDialog,
    openDialog: openDialog,
    closeDialog: closeDialog,
    trapFocus: trapFocus,
    setLoading: setLoading,
    setFieldError: setFieldError,
    clearFieldErrors: clearFieldErrors,
    errorMessage: errorMessage,
    reducedMotion: reducedMotion,
  };

  // Session tugagan (401): toast va login sahifasiga yo'naltirish. Xato baribir reject qilinadi, sahifa kodi
  // err.pfHandled ni ko'rib ikkinchi toast chiqarmaydi.
  if (window.axios) {
    window.axios.interceptors.response.use(
      (response) => response,
      (err) => {
        if (err && err.response && err.response.status === 401) {
          err.pfHandled = true;
          toast(errorMessage(err, "Your session has expired. Please log in again."), "error");
          setTimeout(() => window.location.assign("/admin/login"), 1400);
        }
        return Promise.reject(err);
      },
    );
  }

  document.addEventListener("DOMContentLoaded", () => {
    // 1) Server bergan toast (<body data-toast>), keyin ?toast= URL'dan olib tashlanadi (yangilaganda qayta chiqmasin).
    const body = document.body;
    if (body.dataset.toast) toast(body.dataset.toast, body.dataset.toastType);
    const url = new URL(window.location.href);
    if (url.searchParams.has("toast")) {
      url.searchParams.delete("toast");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    // 2) Telefon menyusi (hamburger).
    const sidebar = document.getElementById("pf-sidebar");
    const toggle = sidebar && sidebar.querySelector(".pf-sidebar-toggle");
    if (toggle) {
      toggle.addEventListener("click", () => {
        const open = !sidebar.classList.contains("is-open");
        sidebar.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
    }

    // 3) Logout: o'zimizning tasdiqlash oynasi.
    document.querySelectorAll("[data-logout]").forEach((link) => {
      link.addEventListener("click", async (event) => {
        event.preventDefault();
        const ok = await confirmDialog({
          title: "Log out?",
          message: "You will need to log in again to manage the shop.",
          confirmText: "Log out",
        });
        if (ok) window.location.assign(link.getAttribute("href"));
      });
    });

    // 4) data-loading-form: oddiy (sahifa qayta yuklanadigan) formalar — submit'dan keyin tugma spinner bo'ladi.
    // Sahifa o'z tekshiruvida submit'ni to'xtatgan bo'lsa (defaultPrevented) spinner yoqilmaydi. Tekshiruv keyinroq
    // ulangan handler'da bo'lishi mumkin, shuning uchun natija hamma handler'lardan keyin (setTimeout 0) o'qiladi.
    document.querySelectorAll("form[data-loading-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        setTimeout(() => {
          if (!event.defaultPrevented) setLoading(form.querySelector('[type="submit"]'), true);
        }, 0);
      });
    });

    // 5) Sahifa dialoglari (.pf-dialog-backdrop[data-dialog]): [data-dialog-close] tugmasi, fonni bosish va Esc yopadi,
    // Tab fokus dialog ichida aylanadi. Ochish — sahifa JS'i pf.openDialog(backdrop) bilan.
    document.querySelectorAll(".pf-dialog-backdrop[data-dialog]").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop || event.target.closest("[data-dialog-close]")) closeDialog(backdrop);
      });
      backdrop.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closeDialog(backdrop);
        } else if (event.key === "Tab") trapFocus(backdrop, event);
      });
    });

    // 6) Kirish animatsiyasi (<body data-rise>).
    runRise();
  });

  // Orqaga tugmasi bilan sahifa keshdan qaytsa, tugmalar yuklanish holatida qolib ketmasin.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) document.querySelectorAll(".pf-btn.is-loading").forEach((btn) => setLoading(btn, false));
  });
})();
