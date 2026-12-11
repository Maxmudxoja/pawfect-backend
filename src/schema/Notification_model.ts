// NOTIFICATION SCHEMA: "notifications" collection. User'ga avtomatik ishlar (src/jobs) yozadigan bildirishnomalar.
// Bog'lanish: Member (kimga) + notificationRefId (pet yoki booking id, turiga qarab).
import mongoose, { Schema } from "mongoose";
import {
  NOTIFICATION_TTL_DAYS,
  NotificationType,
} from "../libs/enums/notification_enum";

// Frontend uchun tuzilgan ma'lumot (turiga qarab faqat kerakli maydonlar to'ldiriladi).
const notificationDataSchema = new Schema(
  {
    petName: { type: String },
    vaccineName: { type: String },
    nextDueAt: { type: Date },
    startAt: { type: Date },
    groomerName: { type: String },
    serviceName: { type: String },
  },
  { _id: false },
);

const notificationSchema = new Schema(
  {
    // Bildirishnoma egasi.
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },

    notificationType: {
      type: String,
      enum: NotificationType,
      required: true,
    },

    // Zaxira inglizcha sarlavha va matn (frontend notificationData dan o'zi tuzishi mumkin).
    notificationTitle: {
      type: String,
      required: true,
    },

    notificationMessage: {
      type: String,
      required: true,
    },

    // VACCINE_DUE -> petId, BOOKING_REMINDER / BOOKING_NO_SHOW -> bookingId.
    notificationRefId: {
      type: Schema.Types.ObjectId,
      required: true,
    },

    // Dublikatni ajratuvchi kalit: VACCINE_DUE -> "<vaccineName>:<nextDueAt KST sana>", bronlar -> "<startAt KST sana>".
    dedupeKey: {
      type: String,
      required: true,
    },

    notificationData: {
      type: notificationDataSchema,
      default: {},
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, collection: "notifications" },
);

// Dublikat bo'lmasligi kafolati: ish ikki marta ishlasa ham bitta hodisa uchun bitta bildirishnoma.
notificationSchema.index(
  { memberId: 1, notificationType: 1, notificationRefId: 1, dedupeKey: 1 },
  { unique: true },
);
// "Mening bildirishnomalarim" ro'yxati (yangisi tepada).
notificationSchema.index({ memberId: 1, createdAt: -1 });
// TTL: createdAt dan NOTIFICATION_TTL_DAYS kun o'tgach MongoDB hujjatni o'zi o'chiradi.
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: NOTIFICATION_TTL_DAYS * 24 * 3600 },
);

export default mongoose.model("Notification", notificationSchema);
