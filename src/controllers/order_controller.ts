// ORDER CONTROLLER (SPA): barcha handler'lar verifyAuth dan keyin ishlaydi, shuning uchun req.member doim mavjud.
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { Response } from "express";
import { ExtendedRequest } from "../libs/types/member";
import OrderService from "../models/Order.service";
import {
  OrderInquiry,
  OrderItemInput,
  OrderUpdateInput,
} from "../libs/types/order";
import {
  ORDER_LIST_DEFAULT_LIMIT,
  ORDER_LIST_MAX_LIMIT,
  ORDER_MAX_LINES,
  OrderStatus,
} from "../libs/enums/order_enum";
import { parsePositiveIntQuery } from "../libs/utils/queryParams";

const orderController: T = {};

const orderService = new OrderService();

// POST /order/create -> body: [{ productId, itemQuantity }, ...] (1..ORDER_MAX_LINES ta qator).
// Har qatordan FAQAT productId va itemQuantity olinadi (whitelist): itemPrice, orderTotal va boshqalar kelsa ham tashlanadi —
// narxni server bazadan oladi. Massiv bo'lmasa, bo'sh yoki juda uzun bo'lsa 400. Muvaffaqiyatli bo'lsa 201.
orderController.createOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("createOrder");
    const body = req.body;
    if (!Array.isArray(body) || body.length === 0 || body.length > ORDER_MAX_LINES)
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ORDER_ITEMS);

    const input: OrderItemInput[] = body.map((item: T) => ({
      productId: item?.productId,
      itemQuantity: item?.itemQuantity,
    }));

    const result = await orderService.createOrder(req.member, input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error createOrder ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /order/all?orderStatus=&page=&limit= -> userning buyurtmalari (orderItems, productData bilan).
// orderStatus ixtiyoriy, OrderStatus enum'ida bo'lmasa 400. page/limit berilmasa default 1/10;
// yuborilgan qiymat butun son emas yoki chegaradan tashqarida (page >= 1, limit 1..50) bo'lsa 400 INVALID_QUERY.
orderController.getMyOrders = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getMyOrders");
    const { page, limit, orderStatus } = req.query;
    const inquiry: OrderInquiry = {
      page: parsePositiveIntQuery(page, 1),
      limit: parsePositiveIntQuery(
        limit,
        ORDER_LIST_DEFAULT_LIMIT,
        ORDER_LIST_MAX_LIMIT,
      ),
    };

    if (orderStatus !== undefined) {
      const status = String(orderStatus);
      if (!Object.values(OrderStatus).includes(status as OrderStatus))
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      inquiry.orderStatus = status as OrderStatus;
    }

    const result = await orderService.getMyOrders(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getMyOrders ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /order/update -> body: { orderId, orderStatus }. Faqat shu ikki maydon olinadi (whitelist).
// orderStatus OrderStatus enum'ida bo'lmasa 400; o'tish qoidalari (ORDER_TRANSITIONS) service'da tekshiriladi.
orderController.updateOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("updateOrder");
    const body = req.body ?? {};
    if (!Object.values(OrderStatus).includes(body.orderStatus))
      throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

    const input: OrderUpdateInput = {
      orderId: body.orderId,
      orderStatus: body.orderStatus,
    };

    const result = await orderService.updateOrder(req.member, input);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error updateOrder ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default orderController;
