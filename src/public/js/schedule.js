// ADMIN GROOMING JADVALI (views/schedule.ejs).
// - Status tugmalari: POST /admin/booking/status (axios, JSON). Sahifa yangilanmaydi: kartochka rangi, pill, tugmalar va
//   kun statistikasi joyida yangilanadi. Check in / Cancel / No-show — pf.confirm, Done — izoh dialogi.
// - DONE bo'lganda kartochkadan kichik panja izlari sachraydi (faqat harakat cheklanmagan bo'lsa).
// - Pet nomi bosilganda pet dialogi (matn faqat textContent bilan qo'yiladi — XSS yo'q).
// - Bugungi kunda hozirgi vaqt chizig'i har daqiqada siljiydi.
// - Matni sig'magan qisqa kartochka sichqoncha / klaviatura fokusida kengayadi, Esc yoki chiqib ketish yopadi.
(function () {
  const SLOT_MINUTES = 30;
  const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
  // Yangi status -> keyingi ruxsat etilgan tugmalar (BOOKING_TRANSITIONS bilan bir xil; BOOKED ga hech qachon qaytilmaydi).
  const NEXT_ACTIONS = { CHECKED_IN: ["DONE"], DONE: [], CANCELLED: [], NO_SHOW: [] };
  const ACTION_BUTTONS = {
    DONE: { label: "Done", css: "pf-btn--primary" },
  };
  const CONFIRMS = {
    CHECKED_IN: { title: "Check in this pet?", confirmText: "Check in", message: "The booking moves to In progress." },
    CANCELLED: { title: "Cancel this booking?", confirmText: "Cancel booking", cancelText: "Keep it", danger: true, message: "The time slot becomes free again. This cannot be undone." },
    NO_SHOW: { title: "Mark as no-show?", confirmText: "Mark no-show", cancelText: "Keep it", danger: true, message: "The customer did not come. This cannot be undone." },
  };
  const SUCCESS = {
    CHECKED_IN: "Checked in.",
    DONE: "Grooming finished.",
    CANCELLED: "Booking cancelled.",
    NO_SHOW: "Marked as no-show.",
  };
  const PAW_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="6" cy="9.5" rx="2" ry="2.6"/><ellipse cx="10" cy="6" rx="2" ry="2.6"/><ellipse cx="14.5" cy="6" rx="2" ry="2.6"/><ellipse cx="18.4" cy="9.6" rx="2" ry="2.6"/><path d="M12.2 11.2c2.9 0 5.6 3.4 5.6 5.9 0 1.9-1.6 2.6-3 2.3-1-.2-1.7-.7-2.6-.7s-1.6.5-2.6.7c-1.4.3-3-.4-3-2.3 0-2.5 2.7-5.9 5.6-5.9z"/></svg>';

  const grid = document.querySelector("[data-schedule-grid]");

  // "HH:mm" -> kun boshidan daqiqalar.
  function toMinutes(hhmm) {
    const [hours, minutes] = String(hhmm).split(":").map(Number);
    return hours * 60 + minutes;
  }

  // Kartochkadagi data-pet (server JSON). Buzilgan bo'lsa null.
  function readPet(card) {
    try {
      return JSON.parse(card.dataset.pet || "null");
    } catch (err) {
      return null;
    }
  }

  // ---------- Pet dialogi ----------
  function openPetDialog(pet) {
    const dialog = document.getElementById("pet-dialog");
    document.getElementById("pet-dialog-title").textContent = pet.petName;
    const meta = [pet.petSpecies === "CAT" ? "Cat" : pet.petSpecies === "DOG" ? "Dog" : pet.petSpecies];
    if (pet.petBreed) meta.push(pet.petBreed);
    if (pet.petWeightKg) meta.push(pet.petWeightKg + " kg");
    document.getElementById("pet-dialog-meta").textContent = meta.filter(Boolean).join(" · ");

    const notes = document.getElementById("pet-dialog-notes");
    notes.textContent = pet.petCareNotes || "No care notes yet.";
    notes.classList.toggle("is-empty", !pet.petCareNotes);

    const allergies = document.getElementById("pet-dialog-allergies");
    allergies.replaceChildren();
    const allergyList = Array.isArray(pet.petAllergies) ? pet.petAllergies : [];
    if (allergyList.length) {
      allergyList.forEach((allergy) => {
        const item = document.createElement("li");
        item.textContent = allergy;
        allergies.appendChild(item);
      });
    } else {
      const item = document.createElement("li");
      item.className = "is-empty";
      item.textContent = "None recorded";
      allergies.appendChild(item);
    }

    const vaccinations = document.getElementById("pet-dialog-vaccinations");
    vaccinations.replaceChildren();
    const vaccineList = Array.isArray(pet.petVaccinations) ? pet.petVaccinations : [];
    if (vaccineList.length) {
      vaccineList.forEach((v) => {
        const row = document.createElement("tr");
        [v.vaccineName, v.vaccinatedAt, v.nextDueAt || "—"].forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });
        vaccinations.appendChild(row);
      });
    } else {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 3;
      cell.className = "pf-muted";
      cell.textContent = "No records";
      row.appendChild(cell);
      vaccinations.appendChild(row);
    }
    pf.openDialog(dialog, dialog.querySelector("[data-dialog-close]"));
  }

  // ---------- Statistika (sahifadagi kartochkalardan qayta hisoblanadi) ----------
  function refreshStats() {
    const cards = Array.from(document.querySelectorAll(".pf-bk"));
    const count = (statuses) => cards.filter((card) => statuses.includes(card.dataset.status)).length;
    const revenue = cards
      .filter((card) => ["BOOKED", "CHECKED_IN", "DONE"].includes(card.dataset.status))
      .reduce((sum, card) => sum + Number(card.dataset.price || 0), 0);
    // Server (getDaySchedule) va dashboard bilan bir xil: total = faol bronlar, bekor qilinganlar alohida.
    const values = {
      total: count(["BOOKED", "CHECKED_IN", "DONE"]),
      pending: count(["BOOKED"]),
      progress: count(["CHECKED_IN"]),
      done: count(["DONE"]),
      cancelled: count(["CANCELLED", "NO_SHOW"]),
      revenue: pf.formatWon(revenue),
    };
    Object.keys(values).forEach((key) => {
      const el = document.querySelector('[data-stat="' + key + '"]');
      if (el) el.textContent = values[key];
    });
  }

  // ---------- Kartochkani yangi statusga o'tkazish ----------
  function renderActions(card, status) {
    const old = card.querySelector(".pf-bk-actions");
    if (old) old.remove();
    const actions = NEXT_ACTIONS[status] || [];
    if (!actions.length) return;
    const wrap = document.createElement("div");
    wrap.className = "pf-bk-actions";
    actions.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pf-btn pf-btn--sm " + ACTION_BUTTONS[action].css;
      button.dataset.action = action;
      const label = document.createElement("span");
      label.textContent = ACTION_BUTTONS[action].label;
      button.appendChild(label);
      wrap.appendChild(button);
    });
    card.appendChild(wrap);
  }

  function applyStatus(card, booking) {
    const status = booking.bookingStatus;
    card.classList.remove("pf-bk--" + card.dataset.status);
    card.classList.add("pf-bk--" + status);
    card.dataset.status = status;
    pf.setPill(card.querySelector(".pf-pill"), status);

    if (booking.groomerNote) {
      const note = card.querySelector("[data-note]");
      note.querySelector("[data-note-text]").textContent = booking.groomerNote;
      note.hidden = false;
      // Server petCareNotes ni shu izoh bilan almashtirdi — pet dialogi ham yangisini ko'rsatsin.
      const pet = readPet(card);
      if (pet) {
        pet.petCareNotes = booking.groomerNote;
        card.dataset.pet = JSON.stringify(pet);
      }
    }
    renderActions(card, status);
    refreshStats();
    if (status === "DONE") pawSplash(card);
  }

  // DONE: kartochka markazidan 7 ta kichik panja izi har tomonga sachrab, so'nib yo'qoladi.
  function pawSplash(card) {
    if (!window.anime || pf.reducedMotion()) return;
    const splash = document.createElement("span");
    splash.className = "pf-splash";
    splash.setAttribute("aria-hidden", "true");
    const total = 7;
    for (let i = 0; i < total; i++) splash.insertAdjacentHTML("beforeend", PAW_SVG);
    card.appendChild(splash);
    const paws = splash.querySelectorAll("svg");
    window.anime({
      targets: paws,
      translateX: (el, i) => Math.cos((i / total) * Math.PI * 2) * (60 + Math.random() * 30),
      translateY: (el, i) => Math.sin((i / total) * Math.PI * 2) * (40 + Math.random() * 20),
      rotate: () => -40 + Math.random() * 80,
      scale: [0.3, 1],
      opacity: [{ value: 1, duration: 120 }, { value: 0, duration: 520, delay: 260 }],
      duration: 900,
      delay: window.anime.stagger(25),
      easing: "easeOutCubic",
      complete: () => splash.remove(),
    });
  }

  // POST /admin/booking/status. Xato bo'lsa toast (401 ni ui.js o'zi ko'rsatadi va login'ga yuboradi).
  async function changeStatus(card, status, button, groomerNote) {
    pf.setLoading(button, true);
    try {
      const response = await axios.post("/admin/booking/status", {
        bookingId: card.dataset.bookingId,
        bookingStatus: status,
        groomerNote: groomerNote,
      });
      const booking = response.data && response.data.data;
      if (!booking || !booking.bookingStatus) throw new Error("Unexpected response");
      applyStatus(card, booking);
      pf.toast(SUCCESS[status] || "Booking updated.");
      // Bosilgan tugma o'chib ketdi — fokus yo'qolmasin, kartochkadagi pet tugmasiga o'tadi.
      setTimeout(() => {
        if (!document.activeElement || document.activeElement === document.body) {
          const petButton = card.querySelector("[data-pet-open]");
          if (petButton) petButton.focus({ preventScroll: true });
        }
      }, 0);
      return true;
    } catch (err) {
      console.log(err);
      if (!err.pfHandled) pf.toast(pf.errorMessage(err, "Could not update the booking."), "error");
      if (button.isConnected) pf.setLoading(button, false);
      return false;
    }
  }

  // ---------- Hozirgi vaqt chizig'i ----------
  function updateNowLine() {
    const line = grid && grid.querySelector("[data-now-line]");
    if (!line) return;
    const now = new Date(Date.now() + KST_OFFSET_MS);
    const kstDate = now.toISOString().slice(0, 10);
    const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const rangeStart = toMinutes(grid.dataset.rangeStart);
    const rangeEnd = rangeStart + Number(grid.dataset.rows) * SLOT_MINUTES;
    if (kstDate !== grid.dataset.date || minutes < rangeStart || minutes >= rangeEnd) {
      line.hidden = true;
      return;
    }
    const styles = getComputedStyle(grid);
    const headH = parseFloat(styles.getPropertyValue("--head-h")) || 58;
    const rowH = parseFloat(styles.getPropertyValue("--row-h")) || 72;
    line.style.top = headH + ((minutes - rangeStart) / SLOT_MINUTES) * rowH + "px";
    const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
    const mm = String(minutes % 60).padStart(2, "0");
    line.querySelector(".pf-now-label").textContent = hh + ":" + mm;
    line.hidden = false;
  }

  // ---------- Qisqa kartochkani kengaytirish ----------
  // Matni sig'magan kartochka: sichqoncha HOVER_DELAY turganda yoki klaviatura fokusi (Tab) kelganda .is-expanded.
  // Yopiladi: sichqoncha chiqib ketsa (klaviatura fokusi ichida bo'lmasa), fokus kartochkadan chiqsa yoki Esc.
  // Kechikish tufayli sichqoncha ustidan o'tib ketganda kartochka ochilmaydi va ostidagi tugmalarni to'smaydi.
  const HOVER_DELAY = 250;
  function isClipped(card) {
    return card.scrollHeight > card.clientHeight + 1;
  }
  function collapse(card) {
    card.classList.remove("is-expanded");
  }
  function expand(card) {
    if (card.classList.contains("is-expanded") || !isClipped(card)) return;
    grid.querySelectorAll(".pf-bk.is-expanded").forEach(collapse);
    card.classList.add("is-expanded");
  }
  function hasKeyboardFocus(card) {
    const active = document.activeElement;
    return !!active && card.contains(active) && active.matches(":focus-visible");
  }
  function setupExpand() {
    grid.querySelectorAll(".pf-bk").forEach((card) => {
      let timer = null;
      card.addEventListener("mouseenter", () => {
        timer = setTimeout(() => expand(card), HOVER_DELAY);
      });
      card.addEventListener("mouseleave", () => {
        clearTimeout(timer);
        if (!hasKeyboardFocus(card)) collapse(card);
      });
      card.addEventListener("focusin", (event) => {
        if (event.target.matches(":focus-visible")) expand(card);
      });
      card.addEventListener("focusout", (event) => {
        if (!card.contains(event.relatedTarget)) collapse(card);
      });
      card.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && card.classList.contains("is-expanded")) {
          event.stopPropagation();
          clearTimeout(timer);
          collapse(card);
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Sana tanlanganda darhol o'sha kunga o'tiladi.
    const dateForm = document.querySelector("[data-date-form]");
    if (dateForm) {
      dateForm.addEventListener("change", () => {
        const input = dateForm.querySelector("input");
        if (input.value) dateForm.submit();
      });
    }

    if (!grid) return;

    // Hodisalar delegatsiyasi: tugmalar JS bilan qayta chiziladi, shuning uchun grid darajasida tinglanadi.
    let doneTarget = null;
    grid.addEventListener("click", async (event) => {
      const petButton = event.target.closest("[data-pet-open]");
      if (petButton) {
        const pet = readPet(petButton.closest(".pf-bk"));
        if (pet) openPetDialog(pet);
        return;
      }
      const button = event.target.closest("[data-action]");
      if (!button || button.disabled) return;
      const card = button.closest(".pf-bk");
      const status = button.dataset.action;

      if (status === "DONE") {
        doneTarget = { card: card, button: button };
        const dialog = document.getElementById("done-dialog");
        const note = dialog.querySelector("#done-note");
        note.value = "";
        dialog.querySelector("[data-note-count]").textContent = "0";
        const pet = readPet(card);
        dialog.querySelector("#done-dialog-title").textContent = pet ? "Finish grooming " + pet.petName : "Finish grooming";
        pf.openDialog(dialog, note);
        return;
      }

      const ok = await pf.confirm(CONFIRMS[status] || { title: "Update this booking?" });
      if (ok) changeStatus(card, status, button);
    });

    // DONE dialogi: izoh hisoblagichi va yuborish.
    const doneDialog = document.getElementById("done-dialog");
    const doneForm = doneDialog.querySelector("[data-done-form]");
    const noteInput = doneForm.querySelector("#done-note");
    noteInput.addEventListener("input", () => {
      doneForm.querySelector("[data-note-count]").textContent = String(noteInput.value.length);
    });
    doneForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!doneTarget) return;
      const submit = doneForm.querySelector('[type="submit"]');
      pf.setLoading(submit, true);
      const note = noteInput.value.trim();
      const ok = await changeStatus(doneTarget.card, "DONE", doneTarget.button, note || undefined);
      pf.setLoading(submit, false);
      if (ok) {
        doneTarget = null;
        pf.closeDialog(doneDialog);
      }
    });

    setupExpand();
    updateNowLine();
    setInterval(updateNowLine, 60 * 1000);
    window.addEventListener("resize", updateNowLine);
  });
})();
