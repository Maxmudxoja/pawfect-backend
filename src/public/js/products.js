console.log("Products frontend javascript file");

$(function () {
  $("#process-btn").on("click", () => {
    $(".dish-container").slideToggle(500);
    $("#process-btn").css("display", "none");
  });

  $("#cancel-btn").on("click", () => {
    $(".dish-container").slideToggle(100);
    $("#process-btn").css("display", "flex");
  });

  $(".new-product-status").on("change", async function (e) {
    const id = e.target.id;
    const productStatus = $(`#${id}.new-product-status`).val();

    try {
      const response = await axios.post(`/admin/product/${id}`, {
        productStatus: productStatus,
      });
      console.log("response:", response);
      const result = response.data;
      if (result.data) {
        $(".new-product-status").blur();
      } else alert("Product update failed!");
    } catch (err) {
      console.log(err);
      alert("Product update failed!");
    }
  });
});

// Yangi mahsulot formasi: majburiy maydonlar to'ldirilganini, narx va soni butun son >= 0 ekanini tekshiradi.
// (Asosiy tekshiruv baribir serverda — bu faqat foydalanuvchiga tezkor xabar.)
function validateForm() {
  const productName = $(".product-name").val();
  const productPrice = $(".product-price").val();
  const productLeftCount = $(".product-left-count").val();
  const productCollection = $(".product-collection").val();
  const productTarget = $(".product-target").val();
  const productDesc = $(".product-desc").val();
  const productStatus = $(".product-status").val();

  if (
    productName === "" ||
    productPrice === "" ||
    productLeftCount === "" ||
    productCollection === "" ||
    productTarget === "" ||
    productDesc === "" ||
    productStatus === ""
  ) {
    alert("Please insert all details!");
    return false;
  }

  const isWholeNumber = (value) => /^\d+$/.test(String(value));
  if (!isWholeNumber(productPrice) || !isWholeNumber(productLeftCount)) {
    alert("Price (won) and left count must be whole numbers!");
    return false;
  }
  return true;
}

function previewFileHandler(input, order) {
  const imgClassName = input.className;
  console.log("input:", input);

  const file = $(`.${imgClassName}`).get(0).files[0];
  const fileType = file["type"];
  // Server bilan bir xil ro'yxat (uploader.ts): jpeg, png, webp.
  const validImageType = ["image/jpeg", "image/png", "image/webp"];

  if (!validImageType.includes(fileType)) {
    alert("Please insert only jpeg, jpg, png and webp!");
  } else {
    if (file) {
      const reader = new FileReader();
      reader.onload = function () {
        $(`#image-section-${order}`).attr("src", reader.result);
      };
      reader.readAsDataURL(file);
    }
  }
}
