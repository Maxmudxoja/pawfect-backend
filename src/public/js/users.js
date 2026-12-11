// ADMIN FOYDALANUVCHILAR (views/users.ejs).
// - Qidiruv: sahifadagi qatorlarni nick / telefon bo'yicha yashiradi (serverga so'rov yo'q).
// - Switch: ACTIVE <-> BLOCK -> POST /admin/user/edit { _id, memberStatus }. Bloklashdan oldin pf.confirm.
//   Sahifa yangilanmaydi: switch, pill va sarlavhadagi sonlar joyida yangilanadi.
(function () {
  const searchInput = document.querySelector("[data-search]");

  function rows() {
    return Array.from(document.querySelectorAll("[data-user-rows] tr"));
  }

  // Sarlavhadagi "N users, A active, B blocked".
  function refreshSummary() {
    const all = rows();
    const count = (status) => all.filter((row) => row.dataset.status === status).length;
    const summary = document.querySelector("[data-user-summary]");
    if (summary) {
      summary.textContent =
        all.length + (all.length === 1 ? " user" : " users") + ", " + count("ACTIVE") + " active, " + count("BLOCK") + " blocked";
    }
  }

  function applySearch() {
    const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
    // Telefon raqamini "010-1234" ko'rinishida yozsa ham topilsin: chiziq va bo'shliqlarsiz ham solishtiriladi.
    const digits = query.replace(/[\s-]/g, "");
    const all = rows();
    let visible = 0;
    all.forEach((row) => {
      const text = row.dataset.searchText || "";
      const match = !query || text.includes(query) || (digits && text.replace(/[\s-]/g, "").includes(digits));
      row.hidden = !match;
      if (match) visible++;
    });
    document.querySelector("[data-no-match]").hidden = !(query && all.length && !visible);
    const note = document.querySelector("[data-search-count]");
    if (note) note.textContent = query ? visible + " of " + all.length + " shown" : "";
  }

  async function toggleStatus(row, switchButton) {
    const next = row.dataset.status === "ACTIVE" ? "BLOCK" : "ACTIVE";
    const nick = row.querySelector(".pf-user-nick").textContent;
    if (next === "BLOCK") {
      const ok = await pf.confirm({
        title: "Block " + nick + "?",
        message: "They will not be able to log in or book grooming until you activate them again.",
        confirmText: "Block user",
        danger: true,
      });
      if (!ok) return;
    }
    switchButton.disabled = true;
    try {
      const response = await axios.post("/admin/user/edit", { _id: row.dataset.userId, memberStatus: next });
      const user = response.data && response.data.data;
      if (!user || user.memberStatus !== next) throw new Error("Unexpected response");
      row.dataset.status = next;
      switchButton.setAttribute("aria-checked", String(next === "ACTIVE"));
      pf.setPill(row.querySelector(".pf-pill"), next);
      refreshSummary();
      pf.toast(next === "BLOCK" ? nick + " is blocked." : nick + " is active again.");
    } catch (err) {
      console.log(err);
      if (!err.pfHandled) pf.toast(pf.errorMessage(err, "Could not update the user."), "error");
    } finally {
      switchButton.disabled = false;
      switchButton.focus({ preventScroll: true });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (searchInput) searchInput.addEventListener("input", applySearch);
    document.querySelector("[data-user-rows]").addEventListener("click", (event) => {
      const switchButton = event.target.closest("[data-toggle-status]");
      if (switchButton && !switchButton.disabled) toggleStatus(switchButton.closest("tr"), switchButton);
    });
  });
})();
