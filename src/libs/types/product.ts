// PRODUCT bilan bog'liq TypeScript interfacelari.
import { ObjectId } from "mongoose";
import {
  ProductCollection,
  ProductStatus,
  ProductSortField,
  ProductTarget,
} from "../enums/product_enum";

// Bazadagi mahsulot ko'rinishi (Product_model ga mos).
export interface Product {
  _id: ObjectId;
  productStatus: ProductStatus;
  productCollection: ProductCollection;
  productTarget: ProductTarget;
  productName: string;
  productBrand?: string;
  productPrice: number;
  productLeftCount: number;
  productWeightKg?: number;
  productDesc?: string;
  productImages: string[];
  productViews: number;
  createdAt: Date;
  updatedAt: Date;
}

// Admin yangi mahsulot yaratganda keladigan ma'lumot (req.body + multer'dan rasm yo'llari).
export interface ProductInput {
  productStatus?: ProductStatus;
  productCollection: ProductCollection;
  productTarget?: ProductTarget;
  productName: string;
  productBrand?: string;
  productPrice: number;
  productLeftCount: number;
  productWeightKg?: number;
  productDesc?: string;
  productImages?: string[];
}

// Mahsulotni yangilashda keladigan ma'lumot: hamma maydon ixtiyoriy.
export interface ProductUpdateInput {
  _id: ObjectId;
  productStatus?: ProductStatus;
  productCollection?: ProductCollection;
  productTarget?: ProductTarget;
  productName?: string;
  productBrand?: string;
  productPrice?: number;
  productLeftCount?: number;
  productWeightKg?: number;
  productDesc?: string;
  productImages?: string[];
}

// getProducts uchun req.query dan tuziladigan filter.
export interface ProductInquiry {
  order: ProductSortField;
  page: number;
  limit: number;
  productCollection?: ProductCollection;
  productTarget?: ProductTarget;
  search?: string;
}
