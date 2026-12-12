// PRODUCT SERVICE: mahsulotlar bilan bog'liq business logic. Ichida ViewService ham ishlatiladi (ko'rishlarni hisoblash uchun).
import { T } from "../libs/types/common";
import { shapeIntoMongooseObjectId } from "../libs/config";
import {
  LOW_STOCK_LIST_LIMIT,
  LOW_STOCK_THRESHOLD,
  ProductStatus,
  ProductTarget,
} from "../libs/enums/product_enum";
import { escapeRegex } from "../libs/utils/queryParams";
import Errors, { HttpCode, Message } from "../libs/Errors";
import {
  Product,
  ProductInput,
  ProductInquiry,
  ProductUpdateInput,
} from "../libs/types/product";
import ProductModel from "../schema/Product_model";
import mongoose, { ObjectId } from "mongoose";
import ViewService from "./View.service";
import { ViewInput } from "../libs/types/view";
import { ViewGroup } from "../libs/enums/view_enum";

class ProductService {
  private readonly productModel;

  public viewService;

  constructor() {
    this.productModel = ProductModel;
    this.viewService = new ViewService();
  }

  /**SPA*/

  // SPA mahsulotlar ro'yxati (aggregation bilan):
  // match: faqat PROCESS (sotuvdagi) mahsulotlar + ixtiyoriy kategoriya + ixtiyoriy target + nom bo'yicha qidiruv,
  // target: DOG -> DOG va ALL mahsulotlari (ALL = hammaga mos), CAT -> CAT va ALL, ALL -> faqat ALL,
  // qidiruv: matn escape qilinadi (regex emas, oddiy matn), "i" - katta-kichik harf farqsiz,
  // sort: productPrice bo'lsa arzondan qimmatga (1), boshqa maydonlar bo'lsa kamayish tartibida (-1);
  // teng qiymatlarda _id bo'yicha — sahifalar orasida tartib barqaror bo'ladi,
  // skip/limit: pagination (masalan page=2, limit=8 -> 8 tasini tashlab keyingi 8 tasi).
  // Inquiry controller'da tekshirilgan (page/limit butun son, order ruxsat etilgan maydon).
  public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {
    const match: T = { productStatus: ProductStatus.PROCESS };
    if (inquiry.productCollection)
      match.productCollection = inquiry.productCollection;
    if (inquiry.productTarget)
      match.productTarget = {
        $in: [...new Set([inquiry.productTarget, ProductTarget.ALL])],
      };
    if (inquiry.search) {
      match.productName = {
        $regex: new RegExp(escapeRegex(inquiry.search), "i"),
      };
    }

    const direction = inquiry.order === "productPrice" ? 1 : -1;
    const sort: T = { [inquiry.order]: direction, _id: direction };

    const result = await this.productModel
      .aggregate([
        { $match: match },
        { $sort: sort },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
      ])
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return result;
  }

  // SPA bitta mahsulot: id bo'yicha PROCESS holatidagi mahsulotni topadi, topilmasa 404.
  // memberId bo'lsa (user login qilgan bo'lsa) view logikasi ishlaydi:
  // user bu mahsulotni oldin ko'rmagan bo'lsa -> view yoziladi va productViews +1, ko'rgan bo'lsa hech narsa qilinmaydi.
  public async getProduct(
    memberId: ObjectId | null,
    id: string,
  ): Promise<Product> {
    // Noto'g'ri formatdagi id (masalan "abc") ObjectId ga o'girilmaydi — 500 emas, 404 qaytariladi.
    if (typeof id !== "string" || !mongoose.isValidObjectId(id))
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const productId = shapeIntoMongooseObjectId(id);
    let result = await this.productModel
      .findOne({
        _id: productId,
        productStatus: ProductStatus.PROCESS,
      })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    //only authenticated member
    if (memberId) {
      //check existence
      const input: ViewInput = {
        memberId: memberId,
        viewRefId: productId,
        viewGroup: ViewGroup.PRODUCT,
      };
      const existView = await this.viewService.checkViewExistence(input);

      if (!existView) {
        //insert view (save to db)
        await this.viewService.insertMemberView(input);

        //count+1 -> view
        const updatedView = await this.productModel
          .findByIdAndUpdate(
            productId,
            {
              $inc: { productViews: +1 },
            },
            { new: true },
          )
          .exec();

        if (updatedView) result = updatedView;
      }
    }

    return result as unknown as Product;
  }

  /**SSR*/

  // Admin panel: o'chirilganlardan (DELETE — soft delete) tashqari barcha mahsulotlar (PROCESS va PAUSE), yangisi tepada.
  public async getAllProducts(): Promise<Product[]> {
    const result = await this.productModel
      .find({ productStatus: { $ne: ProductStatus.DELETE } })
      .sort({ createdAt: -1 })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return result as unknown as Product[];
  }

  // Admin dashboard: kam qolgan mahsulotlar (DELETE'dan tashqari, PAUSE ham kiradi), eng kami birinchi.
  public async getLowStockProducts(): Promise<Product[]> {
    return await this.productModel
      .find({
        productStatus: { $ne: ProductStatus.DELETE },
        productLeftCount: { $lte: LOW_STOCK_THRESHOLD },
      })
      .sort({ productLeftCount: 1, productName: 1 })
      .limit(LOW_STOCK_LIST_LIMIT)
      .lean<Product[]>()
      .exec();
  }

  // Admin yangi mahsulot yaratadi (input controller'da whitelist qilingan). Unique index (nom+og'irlik) buzilsa yoki validatsiya xatosi bo'lsa 400.
  public async createNewProduct(input: ProductInput): Promise<Product> {
    try {
      return (await this.productModel.create(input)) as unknown as Product;
    } catch (err) {
      console.error("Error , model:createNewProduct:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATED_FAILED);
    }
  }

  // Admin id bo'yicha mahsulotni yangilaydi (masalan productStatus ni PROCESS qilish).
  // input controller'da whitelist qilingan. Noto'g'ri / topilmagan id -> 404. runValidators: enum va min (>= 0) ham tekshiriladi.
  public async updateChosenProduct(
    id: string,
    input: ProductUpdateInput,
  ): Promise<Product> {
    if (typeof id !== "string" || !mongoose.isValidObjectId(id))
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const productId = shapeIntoMongooseObjectId(id);

    let result;
    try {
      result = await this.productModel
        .findOneAndUpdate(
          { _id: productId },
          { $set: input },
          { new: true, runValidators: true },
        )
        .exec();
    } catch (err) {
      console.error("Error, model:updateChosenProduct:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Product;
  }
}

export default ProductService;
