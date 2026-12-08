console.log("Schedule frontend javascript file");

// Pet kartochkasi modali: kartochkadagi data-pet (server JSON) dan petCareNotes, allergiyalar, emlashlarni ko'rsatadi.
// Hamma matn .text() bilan qo'yiladi — foydalanuvchi kiritgan matn HTML sifatida ishlamaydi.
function openPetModal(pet) {
  $("#pet-modal-title").text(`${pet.petName} (${pet.petSpecies})`);

  const meta = [];
  if (pet.petBreed) meta.push(pet.petBreed);
  if (pet.petWeightKg) meta.push(`${pet.petWeightKg} kg`);
  $("#pet-modal-meta").text(meta.join(" · "));

  $("#pet-modal-notes").text(pet.petCareNotes || "No care notes yet.");

  const allergies = $("#pet-modal-allergies").empty();
  if (pet.petAllergies && pet.petAllergies.length) {
    pet.petAllergies.forEach((allergy) => allergies.append($("<li>").text(allergy)));
  } else allergies.append($("<li>").text("None"));

  const vaccinations = $("#pet-modal-vaccinations").empty();
  if (pet.petVaccinations && pet.petVaccinations.length) {
    pet.petVaccinations.forEach((v) => {
      vaccinations.append(
        $("<tr>")
          .append($("<td>").text(v.vaccineName))
          .append($("<td>").text(v.vaccinatedAt))
          .append($("<td>").text(v.nextDueAt || "—")),
      );
    });
  } else vaccinations.append($("<tr>").append($("<td colspan='3'>").text("No records")));

  $("#pet-modal").addClass("open");
}

// Admin status o'zgartirish: POST /admin/booking/status, muvaffaqiyatli bo'lsa sahifa yangilanadi.
// Session tugagan bo'lsa server JSON emas, alert'li HTML qaytaradi — u holda login sahifasiga yuboriladi.
async function changeBookingStatus(bookingId, bookingStatus, groomerNote) {
  try {
    const response = await axios.post("/admin/booking/status", {
      bookingId: bookingId,
      bookingStatus: bookingStatus,
      groomerNote: groomerNote,
    });
    if (response.data && response.data.data) {
      window.location.reload();
    } else {
      alert("Session expired, please login again.");
      window.location.replace("/admin/login");
    }
  } catch (err) {
    console.log(err);
    const message = err.response && err.response.data && err.response.data.message;
    alert(message || "Booking update failed!");
  }
}

$(function () {
  let doneBookingId = null;

  // Status tugmalari. DONE — izoh oynasini ochadi, qolganlari tasdiqlashdan keyin darhol yuboriladi.
  $(".status-action").on("click", function () {
    const card = $(this).closest(".booking-card");
    // .attr: jQuery .data() raqamga o'xshagan id ni songa o'girib yuborishi mumkin.
    const bookingId = card.attr("data-booking-id");
    const nextStatus = $(this).attr("data-status");

    if (nextStatus === "DONE") {
      doneBookingId = bookingId;
      $("#done-note").val("");
      $("#done-modal").addClass("open");
      return;
    }

    const labels = { CHECKED_IN: "check in", CANCELLED: "cancel", NO_SHOW: "mark as no-show" };
    if (confirm(`Do you want to ${labels[nextStatus] || nextStatus} this booking?`)) {
      changeBookingStatus(bookingId, nextStatus);
    }
  });

  $("#done-submit").on("click", function () {
    if (!doneBookingId) return;
    changeBookingStatus(doneBookingId, "DONE", $("#done-note").val());
  });

  // Pet nomini bosganda modal ochiladi.
  $(".booking-card .card-pet").on("click", function () {
    const pet = $(this).closest(".booking-card").data("pet");
    if (pet) openPetModal(pet);
  });

  // Modalni yopish: X tugmasi yoki fonni bosish.
  $(".pf-modal-close").on("click", function () {
    $(this).closest(".pf-modal-backdrop").removeClass("open");
  });
  $(".pf-modal-backdrop").on("click", function (e) {
    if (e.target === this) $(this).removeClass("open");
  });
});
