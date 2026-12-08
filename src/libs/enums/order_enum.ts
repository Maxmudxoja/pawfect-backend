// Buyurtma holati: PAUSE = savatda/to'lanmagan (default), PROCESS = jarayonda,
// FINISH = yakunlangan, DELETE = bekor qilingan.
export enum OrderStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  FINISH = "FINISH",
  DELETE = "DELETE",
}

// Yetkazish (Koreya, wonda): mahsulotlar summasi FREE_DELIVERY_MIN va undan ko'p bo'lsa bepul, aks holda DELIVERY_FEE.
export const FREE_DELIVERY_MIN = 50000;
export const DELIVERY_FEE = 3000;

// Bitta mahsulotdan buyurtmadagi maksimal soni (bir xil productId lar birlashtirilgandan keyin ham).
export const ORDER_ITEM_MAX_QUANTITY = 99;

// Bitta buyurtmadagi har xil mahsulotlar (qatorlar) maksimal soni.
export const ORDER_MAX_LINES = 20;
