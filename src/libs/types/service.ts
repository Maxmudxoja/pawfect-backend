// SERVICE va GROOMER bilan bog'liq TypeScript interfacelari.
import { ObjectId } from "mongoose";
import {
  GroomerStatus,
  ServiceCategory,
  ServiceStatus,
} from "../enums/service_enum";
import { PetSize } from "../enums/pet_enum";

export interface SizeOption {
  price: number;
  durationMin: number;
}

export interface Service {
  _id: ObjectId;
  serviceStatus: ServiceStatus;
  serviceCategory: ServiceCategory;
  serviceName: string;
  serviceDesc?: string;
  serviceImage?: string;
  servicePricing: Record<PetSize, SizeOption>;
}

export interface ServiceInput {
  serviceCategory: ServiceCategory;
  serviceName: string;
  serviceDesc?: string;
  serviceImage?: string;
  servicePricing: Record<PetSize, SizeOption>;
}

export interface Groomer {
  _id: ObjectId;
  groomerStatus: GroomerStatus;
  groomerName: string;
  groomerImage?: string;
  groomerDesc?: string;
  workDays: number[];
  workStart: string; // "HH:mm"
  workEnd: string; // "HH:mm"
}

export interface GroomerInput {
  groomerName: string;
  groomerImage?: string;
  groomerDesc?: string;
  workDays?: number[];
  workStart?: string;
  workEnd?: string;
}

// GET /service/all query'si: ixtiyoriy kategoriya filtri.
export interface ServiceInquiry {
  serviceCategory?: ServiceCategory;
}
