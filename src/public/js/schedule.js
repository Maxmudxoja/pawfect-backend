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

$(function () {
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
