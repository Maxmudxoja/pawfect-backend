import { ObjectId } from "mongoose";
import { NotificationType } from "../enums/notification_enum";

// Frontend matnni o'zi tuzishi uchun turiga qarab kerakli ma'lumotlar (notificationMessage — zaxira inglizcha matn).
// VACCINE_DUE: petName, vaccineName, nextDueAt; BOOKING_REMINDER / BOOKING_NO_SHOW: petName, startAt, groomerName, serviceName.
export interface NotificationData {
  petName?: string;
  vaccineName?: string;
  nextDueAt?: Date;
  startAt?: Date;
  groomerName?: string;
  serviceName?: string;
}

// Bazadagi bildirishnoma.
export interface Notification {
  _id: ObjectId;
  memberId: ObjectId;
  notificationType: NotificationType;
  notificationTitle: string;
  notificationMessage: string;
  notificationRefId: ObjectId;
  dedupeKey: string;
  notificationData: NotificationData;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Ishlar (jobs) yangi bildirishnoma yozganda beradigan ma'lumot.
// { memberId, notificationType, notificationRefId, dedupeKey } — bir xil bo'lsa ikkinchi marta yozilmaydi.
export interface NotificationInput {
  memberId: any;
  notificationType: NotificationType;
  notificationTitle: string;
  notificationMessage: string;
  notificationRefId: any;
  dedupeKey: string;
  notificationData: NotificationData;
}

// GET /notification/my filtri: sahifa, limit va ixtiyoriy isRead.
export interface NotificationInquiry {
  page: number;
  limit: number;
  isRead?: boolean;
}
