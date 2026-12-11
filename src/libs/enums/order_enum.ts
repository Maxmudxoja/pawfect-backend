// Buyurtma holati: PAUSE = savatda/to'lanmagan (default), PROCESS = jarayonda,
// FINISH = yakunlangan, DELETE = bekor qilingan.
export enum OrderStatus {
  PAUSE = "PAUSE",
  PROCESS = "PROCESS",
  FINISH = "FINISH",
  DELETE = "DELETE",
}

// User uchun qaysi holatdan qaysi holatga o'tish mumkin (BOOKING_TRANSITIONS kabi). Service shu jadval bilan tekshiradi:
// PAUSE -> PROCESS (to'lov), PAUSE -> DELETE (bekor qilish), PROCESS -> FINISH (qabul qildim). Boshqa hammasi -> 400.
// Shunday qilib PROCESS -> PAUSE -> PROCESS aylanmasi bilan ball yig'ib bo'lmaydi.
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PAUSE]: [OrderStatus.PROCESS, OrderStatus.DELETE],
  [OrderStatus.PROCESS]: [OrderStatus.FINISH],
  [OrderStatus.FINISH]: [],
  [OrderStatus.DELETE]: [],
};

// Yetkazish (Koreya, wonda): mahsulotlar summasi FREE_DELIVERY_MIN va undan ko'p bo'lsa bepul, aks holda DELIVERY_FEE.
export const FREE_DELIVERY_MIN = 50000;
export const DELIVERY_FEE = 3000;

// Bitta mahsulotdan buyurtmadagi maksimal soni (bir xil productId lar birlashtirilgandan keyin ham).
export const ORDER_ITEM_MAX_QUANTITY = 99;

// Bitta buyurtmadagi har xil mahsulotlar (qatorlar) maksimal soni.
export const ORDER_MAX_LINES = 20;

// GET /order/all: standart sahifa hajmi va maksimal limit.
export const ORDER_LIST_DEFAULT_LIMIT = 10;
export const ORDER_LIST_MAX_LIMIT = 50;
