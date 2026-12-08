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
import { ORDER_MAX_LINES, OrderStatus } from "../libs/enums/order_enum";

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

// GET /order/all -> req.query dan page, limit, orderStatus ni olib OrderInquiry tuzadi va userning buyurtmalarini qaytaradi.
orderController.getMyOrders = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("getMyOrders");

    const { page, limit, orderStatus } = req.query;
    console.log("req.query: ", req.query);

    const inquiry: OrderInquiry = {
      page: Number(page),
      limit: Number(limit),
      orderStatus: orderStatus as OrderStatus,
    };
    console.log("inquiry: ", inquiry);

    const result = await orderService.getMyOrders(req.member, inquiry);

    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error getMyOrders ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /order/update -> req.body { orderId, orderStatus } bilan userning buyurtmasi statusini o'zgartiradi.
orderController.updateOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("updateOrder");

    const input: OrderUpdateInput = req.body;
    console.log("input: ", input);

    const result = await orderService.updateOrder(req.member, input);

    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error getMyOrders ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default orderController;
