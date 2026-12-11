// ORDER SERVICE: buyurtma yaratish, olish va yangilash. Order, OrderItem va Product modellari bilan,
// ball qo'shish uchun MemberService bilan ishlaydi.
// Asosiy qoida: narx, yetkazish va orderTotal clientdan OLINMAYDI — server mahsulotlarni bazadan olib hisoblaydi.
import mongoose, { ObjectId } from "mongoose";
import OrderItemModel from "../schema/Orderitem_model";
import OrderModel from "../schema/Order_model";
import ProductModel from "../schema/Product_model";
import { Member } from "../libs/types/member";
import {
  Order,
  OrderInquiry,
  OrderItem,
  OrderItemInput,
  OrderUpdateInput,
} from "../libs/types/order";
import { Product } from "../libs/types/product";
import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import {
  DELIVERY_FEE,
  FREE_DELIVERY_MIN,
  ORDER_ITEM_MAX_QUANTITY,
  ORDER_TRANSITIONS,
  OrderStatus,
} from "../libs/enums/order_enum";
import { T } from "../libs/types/common";
import { ProductStatus } from "../libs/enums/product_enum";
import MemberService from "./Member.service";

// Stock o'zgarishi: qaysi mahsulotdan nechta kamaytirildi (kompensatsiya uchun).
interface StockChange {
  productId: ObjectId;
  itemQuantity: number;
}

class OrderService {
  private readonly orderModel;
  private readonly orderItemModel;
  private readonly productModel;
  private readonly memberService;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.productModel = ProductModel;
    this.memberService = new MemberService();
  }

  // Buyurtma yaratish. Client faqat [{ productId, itemQuantity }] yuboradi (controller whitelist qilgan).
  // 1) itemQuantity: butun son, 1..ORDER_ITEM_MAX_QUANTITY; productId to'g'ri ObjectId (aks holda 400 / 404).
  // 2) Bir xil productId lar birlashtiriladi (miqdorlari qo'shiladi), yig'indi ham chegaradan oshmasligi kerak.
  // 3) Mahsulotlar BITTA so'rov bilan bazadan olinadi, faqat productStatus: PROCESS (sotuvda). Topilmasa 404.
  // 4) Yumshoq stock tekshiruvi (bu yerda kamaytirilmaydi, kamaytirish PAUSE -> PROCESS da). Yetmasa 409.
  // 5) itemPrice = productPrice (buyurtma yaratilgan paytdagi narx snapshot'i), summa, yetkazish, orderTotal — SERVER hisoblaydi.
  // 6) Order yaratiladi, keyin itemlar insertMany. Itemlar yozilmasa — kompensatsiya: Order va yozilgan itemlar o'chiriladi.
  public async createOrder(
    member: Member,
    input: OrderItemInput[],
  ): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);

    // 1-2) Tekshirish va birlashtirish: productId -> umumiy miqdor.
    const quantities = new Map<string, number>();
    for (const item of input) {
      if (!this.isValidQuantity(item.itemQuantity))
        throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ITEM_QUANTITY);
      if (
        typeof item.productId !== "string" ||
        !mongoose.isValidObjectId(item.productId)
      )
        throw new Errors(HttpCode.NOT_FOUND, Message.PRODUCT_NOT_FOUND);

      const productId = String(shapeIntoMongooseObjectId(item.productId));
      const total = (quantities.get(productId) ?? 0) + item.itemQuantity;
      if (!this.isValidQuantity(total))
        throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ITEM_QUANTITY);
      quantities.set(productId, total);
    }

    // 3) Sotuvdagi mahsulotlar, bitta so'rov bilan.
    const products = await this.productModel
      .find({
        _id: {
          $in: [...quantities.keys()].map((id) => shapeIntoMongooseObjectId(id)),
        },
        productStatus: ProductStatus.PROCESS,
      })
      .lean<Product[]>()
      .exec();
    if (products.length !== quantities.size)
      throw new Errors(HttpCode.NOT_FOUND, Message.PRODUCT_NOT_FOUND);

    // 4-5) Stock (yumshoq) va narxlar.
    const items = products.map((product) => {
      const itemQuantity = quantities.get(String(product._id)) as number;
      if (itemQuantity > product.productLeftCount)
        throw new Errors(HttpCode.CONFLICT, Message.OUT_OF_STOCK);
      return {
        productId: product._id,
        itemQuantity: itemQuantity,
        itemPrice: product.productPrice,
      };
    });
    const amount = items.reduce(
      (sum, item) => sum + item.itemPrice * item.itemQuantity,
      0,
    );
    const delivery = amount >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE;

    // 6) Order + itemlar, xato bo'lsa kompensatsiya.
    let order;
    try {
      order = await this.orderModel.create({
        orderTotal: amount + delivery,
        orderDelivery: delivery,
        memberId: memberId,
      });
    } catch (err) {
      console.log("Error, model createOrder:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }

    try {
      const orderItems = await this.orderItemModel.insertMany(
        items.map((item) => ({ ...item, orderId: order._id })),
      );
      return {
        ...(order.toJSON() as unknown as Order),
        orderItems: orderItems.map(
          (item) => item.toJSON() as unknown as OrderItem,
        ),
      };
    } catch (err) {
      console.log("Error, model createOrder items:", err);
      await this.rollbackOrder(order._id);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }
  }

  // To'lov paytida buyurtma itemlari bo'yicha stockni ATOMIK kamaytiradi va kamaytirilganlar ro'yxatini qaytaradi.
  // Har item: findOneAndUpdate({ _id, productStatus: PROCESS, productLeftCount: { $gte: qty } }, { $inc: -qty }) —
  // MongoDB'da bitta hujjat ustidagi "tekshir + kamaytir" atomik, shuning uchun stock 0 dan pastga tushmaydi.
  // Biror item yetmasa (yoki mahsulot sotuvdan olingan bo'lsa): shu so'rovda kamaytirilgan oldingi itemlar
  // qaytarib qo'shiladi (kompensatsiya) va 409 OUT_OF_STOCK.
  private async decreaseStock(orderId: any): Promise<StockChange[]> {
    const items = await this.orderItemModel
      .find({ orderId: orderId }, { productId: 1, itemQuantity: 1 })
      .lean<OrderItem[]>()
      .exec();

    const decreased: StockChange[] = [];
    for (const item of items) {
      const updated = await this.productModel
        .findOneAndUpdate(
          {
            _id: item.productId,
            productStatus: ProductStatus.PROCESS,
            productLeftCount: { $gte: item.itemQuantity },
          },
          { $inc: { productLeftCount: -item.itemQuantity } },
        )
        .exec();

      if (!updated) {
        await this.restoreStock(decreased);
        throw new Errors(HttpCode.CONFLICT, Message.OUT_OF_STOCK);
      }
      decreased.push({
        productId: item.productId,
        itemQuantity: item.itemQuantity,
      });
    }
    return decreased;
  }

  // Kompensatsiya: shu so'rov kamaytirgan stockni $inc: +qty bilan qaytaradi. $inc kommutativ — parallel
  // o'zgarishlar bilan aralashsa ham yakuniy son to'g'ri bo'ladi. Xato faqat log qilinadi (asl xatoni yashirmaslik uchun).
  private async restoreStock(changes: StockChange[]): Promise<void> {
    for (const change of changes) {
      try {
        await this.productModel
          .updateOne(
            { _id: change.productId },
            { $inc: { productLeftCount: change.itemQuantity } },
          )
          .exec();
      } catch (err) {
        console.log("Error, restoreStock:", change, err);
      }
    }
  }

  // Kompensatsiya: muvaffaqiyatsiz buyurtmaning yozilgan itemlari va Order'ning o'zi o'chiriladi.
  // Bu yerdagi xato asl xatoni yashirmasligi uchun faqat log qilinadi.
  private async rollbackOrder(orderId: any): Promise<void> {
    try {
      await this.orderItemModel.deleteMany({ orderId: orderId }).exec();
      await this.orderModel.deleteOne({ _id: orderId }).exec();
    } catch (err) {
      console.log("Error, rollbackOrder:", err);
    }
  }

  // Miqdor: number turidagi butun son, 1..ORDER_ITEM_MAX_QUANTITY ("2" string, 0, -1, 1.5, 100 — rad etiladi).
  private isValidQuantity(value: any): boolean {
    return (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= ORDER_ITEM_MAX_QUANTITY
    );
  }

  // Login bo'lgan userning buyurtmalari (aggregation pipeline):
  // $match -> faqat shu user (+ ixtiyoriy status), $sort -> eng yangilari oldin, $skip/$limit -> pagination,
  // 1-$lookup -> orderItems collection'idan shu buyurtma itemlarini "orderItems" ga qo'shadi,
  // 2-$lookup -> o'sha itemlarning productId lari bo'yicha products dan "productData" ni qo'shadi.
  public async getMyOrders(
    member: Member,
    inquiry: OrderInquiry,
  ): Promise<Order[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const match: T = { memberId: memberId };
    if (inquiry.orderStatus) match.orderStatus = inquiry.orderStatus;

    return await this.orderModel
      .aggregate([
        { $match: match },
        { $sort: { updatedAt: -1, _id: -1 } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        {
          $lookup: {
            from: "orderItems",
            localField: "_id",
            foreignField: "orderId",
            as: "orderItems",
          },
        },
        {
          $lookup: {
            from: "products",
            localField: "orderItems.productId",
            foreignField: "_id",
            as: "productData",
          },
        },
      ])
      .exec();
  }

  // Buyurtma statusini o'zgartirish (faqat o'z buyurtmasi):
  // 1) Noto'g'ri / boshqaniki / topilmagan orderId -> 404.
  // 2) ORDER_TRANSITIONS ga ko'ra eski -> yangi o'tish ruxsat etilmagan bo'lsa -> 400.
  // 3) Shartli (atomik) update: { _id, memberId, orderStatus: eski }. Ikki so'rov bir vaqtda kelsa faqat bittasi o'tadi,
  //    ikkinchisi null oladi -> 400. Shuning uchun o'tish (va ball) faqat bir marta bo'ladi.
  // To'lov (PAUSE -> PROCESS) da 3-qadamdan OLDIN stock atomik kamaytiriladi (decreaseStock); yetmasa 409, status o'zgarmaydi.
  // Shartli update yutqazsa, kamaytirilgan stock qaytariladi (restoreStock).
  // 4) PAUSE -> PROCESS (to'lov) muvaffaqiyatli bo'lsa userga +1 ball.
  public async updateOrder(
    member: Member,
    input: OrderUpdateInput,
  ): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    if (
      typeof input.orderId !== "string" ||
      !mongoose.isValidObjectId(input.orderId)
    )
      throw new Errors(HttpCode.NOT_FOUND, Message.ORDER_NOT_FOUND);
    const orderId = shapeIntoMongooseObjectId(input.orderId);
    const nextStatus = input.orderStatus;

    const order = await this.orderModel
      .findOne({ _id: orderId, memberId: memberId })
      .lean<Order>()
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.ORDER_NOT_FOUND);

    const prevStatus = order.orderStatus;
    if (!ORDER_TRANSITIONS[prevStatus].includes(nextStatus))
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ORDER_TRANSITION);

    // To'lov (PAUSE -> PROCESS): avval stock atomik kamaytiriladi; yetmasa 409 va status o'zgarmaydi.
    const isPayment =
      prevStatus === OrderStatus.PAUSE && nextStatus === OrderStatus.PROCESS;
    const decreased = isPayment ? await this.decreaseStock(orderId) : [];

    const result = await this.orderModel
      .findOneAndUpdate(
        { _id: orderId, memberId: memberId, orderStatus: prevStatus },
        { $set: { orderStatus: nextStatus } },
        { new: true },
      )
      .lean<Order>()
      .exec();
    if (!result) {
      // Boshqa so'rov statusni oldinroq o'zgartirdi (masalan "to'lash" ikki marta bosildi):
      // shu so'rov kamaytirgan stock qaytariladi, o'tish va ball faqat g'olib so'rovda bo'ladi.
      await this.restoreStock(decreased);
      throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ORDER_TRANSITION);
    }

    if (isPayment) {
      const updatedMember = await this.memberService.addUserPoint(member, 1);
      console.log("addUserPoint result:", updatedMember?.memberPoints ?? null);
    }

    return result;
  }
}

export default OrderService;
