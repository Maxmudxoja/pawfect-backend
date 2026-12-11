// ADMIN MAHSULOTLAR (views/products.ejs).
// - Qidiruv: sahifadagi qatorlarni nomi / brendi bo'yicha yashiradi (serverga so'rov yo'q).
// - Switch: POST /admin/product/:id { productStatus: PROCESS | PAUSE } — sahifa yangilanmaydi.
// - O'chirish: pf.confirm -> { productStatus: DELETE } (soft delete), qator ro'yxatdan olinadi.
// - Yangi mahsulot paneli: 5 tagacha rasm (oldindan ko'rish, olib tashlash), maydonlar tekshiruvi,
//   axios FormData -> 201 { data } — yangi qator jadval boshiga qo'shiladi. Xato bo'lsa { code, message } toast'da.
// Hamma foydalanuvchi matni textContent bilan qo'yiladi.
(function () {
  const CONFIG = window.PF_PRODUCTS || { lowStockThreshold: 3, collections: {}, targets: {} };
  const MAX_IMAGES = 5;
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

  // ---------- Umumiy ----------
  function rows() {
    return Array.from(document.querySelectorAll("[data-product-rows] tr"));
  }

  // Sarlavhadagi "N products, M on sale" va bo'sh holatlar.
  function refreshSummary() {
    const all = rows();
    const onSale = all.filter((row) => row.dataset.status === "PROCESS").length;
    const summary = document.querySelector("[data-product-summary]");
    if (summary) {
      summary.textContent = all.length + (all.length === 1 ? " product" : " products") + ", " + onSale + " on sale";
    }
    document.querySelector("[data-empty]").hidden = all.length > 0;
    applySearch();
  }

  // ---------- Qidiruv ----------
  const searchInput = document.querySelector("[data-search]");
  function applySearch() {
    const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
    const all = rows();
    let visible = 0;
    all.forEach((row) => {
      const match = !query || (row.dataset.searchText || "").includes(query);
      row.hidden = !match;
      if (match) visible++;
    });
    document.querySelector("[data-no-match]").hidden = !(query && all.length && !visible);
    const note = document.querySelector("[data-search-count]");
    if (note) note.textContent = query ? visible + " of " + all.length + " shown" : "";
  }

  // ---------- Status (switch / o'chirish) ----------
  async function updateStatus(row, productStatus) {
    const response = await axios.post("/admin/product/" + row.dataset.productId, { productStatus: productStatus });
    const product = response.data && response.data.data;
    if (!product || product.productStatus !== productStatus) throw new Error("Unexpected response");
    return product;
  }

  async function toggleStatus(row, switchButton) {
    const next = row.dataset.status === "PROCESS" ? "PAUSE" : "PROCESS";
    switchButton.disabled = true;
    try {
      await updateStatus(row, next);
      row.dataset.status = next;
      switchButton.setAttribute("aria-checked", String(next === "PROCESS"));
      pf.setPill(row.querySelector(".pf-pill"), next);
      pf.toast(next === "PROCESS" ? "Product is on sale." : "Product paused.");
      refreshSummary();
    } catch (err) {
      console.log(err);
      if (!err.pfHandled) pf.toast(pf.errorMessage(err, "Could not update the product."), "error");
    } finally {
      switchButton.disabled = false;
    }
  }

  async function deleteProduct(row, button) {
    const name = row.querySelector(".pf-product-name").textContent;
    const ok = await pf.confirm({
      title: "Delete this product?",
      message: "“" + name + "” will be removed from the shop and this list.",
      confirmText: "Delete",
      cancelText: "Keep it",
      danger: true,
    });
    if (!ok) return;
    pf.setLoading(button, true);
    try {
      await updateStatus(row, "DELETE");
      const finish = () => {
        row.remove();
        refreshSummary();
        if (searchInput) searchInput.focus({ preventScroll: true });
      };
      if (window.anime && !pf.reducedMotion()) {
        window.anime({ targets: row, opacity: [1, 0], translateX: [0, 24], duration: 280, easing: "easeInQuad", complete: finish });
      } else finish();
      pf.toast("Product deleted.");
    } catch (err) {
      console.log(err);
      if (!err.pfHandled) pf.toast(pf.errorMessage(err, "Could not delete the product."), "error");
      pf.setLoading(button, false);
    }
  }

  // ---------- Yangi qator (201 javobidan) ----------
  function buildRow(product) {
    const template = document.getElementById("product-row");
    const row = template.content.firstElementChild.cloneNode(true);
    row.dataset.productId = product._id;
    row.dataset.status = product.productStatus;
    row.dataset.searchText = [product.productName, product.productBrand].filter(Boolean).join(" ").toLowerCase();

    const image = (product.productImages || [])[0];
    if (image) {
      const img = document.createElement("img");
      img.src = "/" + String(image).replace(/^\/+/, "");
      img.alt = "";
      img.onerror = () => img.remove();
      row.querySelector(".pf-thumb").appendChild(img);
    }
    row.querySelector(".pf-product-name").textContent = product.productName;
    row.querySelector(".pf-product-meta").textContent =
      (product.productBrand || "No brand") + (product.productWeightKg ? " · " + product.productWeightKg + " kg" : "");
    row.querySelector('[data-col="collection"]').textContent = CONFIG.collections[product.productCollection] || product.productCollection;
    row.querySelector('[data-col="target"]').textContent = CONFIG.targets[product.productTarget] || product.productTarget;
    row.querySelector('[data-col="price"]').textContent = pf.formatWon(product.productPrice);

    const stock = row.querySelector(".pf-stock-count");
    const low = product.productLeftCount <= CONFIG.lowStockThreshold;
    stock.classList.toggle("is-low", low);
    if (low) {
      stock.insertAdjacentHTML(
        "beforeend",
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>',
      );
    }
    stock.appendChild(document.createTextNode(String(product.productLeftCount)));
    if (low) {
      const sr = document.createElement("span");
      sr.className = "pf-sr-only";
      sr.textContent = " (low stock)";
      stock.appendChild(sr);
    }

    const switchButton = row.querySelector("[data-toggle-status]");
    switchButton.setAttribute("aria-checked", String(product.productStatus === "PROCESS"));
    switchButton.setAttribute("aria-label", "On sale: " + product.productName);
    pf.setPill(row.querySelector(".pf-pill"), product.productStatus);
    row.querySelector("[data-delete]").setAttribute("aria-label", "Delete " + product.productName);
    row.classList.add("is-new");
    return row;
  }

  // ---------- Yangi mahsulot paneli ----------
  const drawer = document.getElementById("product-drawer");
  const form = drawer.querySelector("[data-product-form]");
  const imageInput = form.querySelector("[data-image-input]");
  const imageList = form.querySelector("[data-image-list]");
  const imageAdd = form.querySelector("[data-image-add]");
  let images = []; // { file, url }

  function renderImages() {
    imageList.replaceChildren();
    images.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = "pf-image";
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = "Image " + (index + 1) + ": " + item.file.name;
      li.appendChild(img);
      if (index === 0) {
        const badge = document.createElement("span");
        badge.className = "pf-image-badge";
        badge.textContent = "Cover";
        li.appendChild(badge);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "pf-image-remove";
      remove.setAttribute("aria-label", "Remove image " + (index + 1));
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      remove.addEventListener("click", () => {
        URL.revokeObjectURL(item.url);
        images.splice(index, 1);
        renderImages();
        imageInput.focus();
      });
      li.appendChild(remove);
      imageList.appendChild(li);
    });
    imageAdd.hidden = images.length >= MAX_IMAGES;
    const label = imageAdd.querySelector("span");
    label.textContent = images.length ? "Add more (" + images.length + " / " + MAX_IMAGES + ")" : "Add images";
  }

  function addFiles(fileList) {
    const errors = [];
    Array.from(fileList).forEach((file) => {
      if (images.length >= MAX_IMAGES) return errors.push("You can add up to " + MAX_IMAGES + " images.");
      if (!IMAGE_TYPES.includes(file.type)) return errors.push("Only JPG, PNG or WEBP images.");
      if (file.size > MAX_IMAGE_BYTES) return errors.push("Each image must be 5 MB or smaller.");
      images.push({ file: file, url: URL.createObjectURL(file) });
    });
    pf.setFieldError(imageInput, errors[0] || "");
    renderImages();
  }

  function resetForm() {
    form.reset();
    images.forEach((item) => URL.revokeObjectURL(item.url));
    images = [];
    renderImages();
    pf.clearFieldErrors(form);
    form.querySelectorAll(".pf-field-error").forEach((slot) => (slot.textContent = ""));
  }

  // Mijoz tomonidagi tekshiruv (server baribir qayta tekshiradi). Birinchi xatoli maydonga fokus.
  function validate() {
    pf.clearFieldErrors(form);
    const errors = [];
    const field = (name) => form.elements[name];
    const value = (name) => String(field(name).value || "").trim();
    const wholeNumber = (text) => /^\d+$/.test(text);

    if (!value("productName")) errors.push([field("productName"), "Please enter the product name."]);
    if (!wholeNumber(value("productPrice"))) errors.push([field("productPrice"), "Price must be a whole number of won (0 or more)."]);
    if (!wholeNumber(value("productLeftCount"))) errors.push([field("productLeftCount"), "Stock must be a whole number (0 or more)."]);
    const weight = value("productWeightKg");
    if (weight && !(Number(weight) > 0)) errors.push([field("productWeightKg"), "Weight must be more than 0 kg."]);
    if (!images.length) errors.push([imageInput, "Please add at least one image."]);

    errors.forEach(([input, message]) => pf.setFieldError(input, message));
    if (errors.length) errors[0][0].focus();
    return errors.length === 0;
  }

  async function submitForm(event) {
    event.preventDefault();
    if (!validate()) return;
    const submit = form.querySelector('[type="submit"]');
    pf.setLoading(submit, true);

    const data = new FormData();
    ["productName", "productBrand", "productWeightKg", "productCollection", "productTarget", "productPrice", "productLeftCount", "productDesc"].forEach(
      (name) => {
        const value = String(form.elements[name].value || "").trim();
        if (value) data.append(name, value);
      },
    );
    data.append("productStatus", form.elements.productStatus.value);
    images.forEach((item) => data.append("productImages", item.file));

    try {
      const response = await axios.post("/admin/product/create", data);
      const product = response.data && response.data.data;
      if (!product || !product._id) throw new Error("Unexpected response");
      const row = buildRow(product);
      document.querySelector("[data-product-rows]").prepend(row);
      if (searchInput) searchInput.value = "";
      refreshSummary();
      pf.closeDialog(drawer);
      resetForm();
      pf.toast("Product created.");
    } catch (err) {
      console.log(err);
      if (!err.pfHandled) pf.toast(pf.errorMessage(err, "Could not create the product."), "error");
    } finally {
      pf.setLoading(submit, false);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (searchInput) searchInput.addEventListener("input", applySearch);

    document.querySelector("[data-product-rows]").addEventListener("click", (event) => {
      const row = event.target.closest("tr");
      if (!row) return;
      const switchButton = event.target.closest("[data-toggle-status]");
      if (switchButton && !switchButton.disabled) return toggleStatus(row, switchButton);
      const deleteButton = event.target.closest("[data-delete]");
      if (deleteButton && !deleteButton.disabled) deleteProduct(row, deleteButton);
    });

    document.querySelector("[data-open-drawer]").addEventListener("click", () => {
      pf.openDialog(drawer, form.elements.productName);
    });
    imageInput.addEventListener("change", () => {
      addFiles(imageInput.files);
      imageInput.value = ""; // bir xil faylni qayta tanlash mumkin bo'lsin
    });
    form.addEventListener("input", (event) => {
      if (event.target.name && event.target.getAttribute("aria-invalid") === "true") pf.setFieldError(event.target, "");
    });
    form.addEventListener("submit", submitForm);
  });
})();
