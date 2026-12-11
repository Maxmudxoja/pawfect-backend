// NOTIFICATION SERVICE: bildirishnomalarni yozish (jobs uchun) va o'qish (SPA API uchun).
// Har bir user so'rovi { memberId: member._id } sharti bilan — boshqaning bildirishnomasi ko'rinmaydi (404).
import mongoose from "mongoose";
import NotificationModel from "../schema/Notification_model";
import { Member } from "../libs/types/member";
import {
  Notification,
  NotificationInput,
  NotificationInquiry,
} from "../libs/types/notification";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";

class NotificationService {
  private readonly notificationModel;

  constructor() {
    this.notificationModel = NotificationModel;
  }

  // Bildirishnomani FAQAT hali yo'q bo'lsa yozadi (idempotent): upsert + $setOnInsert. Unique index
  // { memberId, notificationType, notificationRefId, dedupeKey } bir vaqtdagi ikki yozuvdan ham himoya qiladi.
  // Yangi yozilgan bo'lsa true, allaqachon bor bo'lsa false.
  public async createOnce(input: NotificationInput): Promise<boolean> {
    const key = {
      memberId: shapeIntoMongooseObjectId(input.memberId),
      notificationType: input.notificationType,
      notificationRefId: shapeIntoMongooseObjectId(input.notificationRefId),
      dedupeKey: input.dedupeKey,
    };
    try {
      const result = await this.notificationModel
        .updateOne(
          key,
          {
            $setOnInsert: {
              notificationTitle: input.notificationTitle,
              notificationMessage: input.notificationMessage,
              notificationData: input.notificationData,
              isRead: false,
            },
          },
          { upsert: true },
        )
        .exec();
      return result.upsertedCount === 1;
    } catch (err: any) {
      // Ikki jarayon bir vaqtda upsert qilsa, ikkinchisi E11000 oladi — bildirishnoma allaqachon bor.
      if (err?.code === 11000) return false;
      throw err;
    }
  }

  // User'ning bildirishnomalari: yangisi tepada, ixtiyoriy isRead filtri, sahifalash.
  public async getMyNotifications(
    member: Member,
    inquiry: NotificationInquiry,
  ): Promise<Notification[]> {
    const match: any = { memberId: shapeIntoMongooseObjectId(member._id) };
    if (inquiry.isRead !== undefined) match.isRead = inquiry.isRead;

    return await this.notificationModel
      .find(match)
      .sort({ createdAt: -1, _id: -1 })
      .skip((inquiry.page - 1) * inquiry.limit)
      .limit(inquiry.limit)
      .lean<Notification[]>()
      .exec();
  }

  // Bitta bildirishnomani o'qilgan qiladi. Noto'g'ri id yoki boshqa user'niki -> 404.
  public async markAsRead(
    member: Member,
    notificationId: unknown,
  ): Promise<Notification> {
    if (
      typeof notificationId !== "string" ||
      !mongoose.isValidObjectId(notificationId)
    )
      throw new Errors(HttpCode.NOT_FOUND, Message.NOTIFICATION_NOT_FOUND);

    const result = await this.notificationModel
      .findOneAndUpdate(
        {
          _id: shapeIntoMongooseObjectId(notificationId),
          memberId: shapeIntoMongooseObjectId(member._id),
        },
        { $set: { isRead: true } },
        { new: true },
      )
      .lean<Notification>()
      .exec();
    if (!result)
      throw new Errors(HttpCode.NOT_FOUND, Message.NOTIFICATION_NOT_FOUND);
    return result;
  }

  // User'ning barcha o'qilmagan bildirishnomalarini o'qilgan qiladi, nechtasi o'zgarganini qaytaradi.
  public async markAllAsRead(member: Member): Promise<{ modifiedCount: number }> {
    const result = await this.notificationModel
      .updateMany(
        { memberId: shapeIntoMongooseObjectId(member._id), isRead: false },
        { $set: { isRead: true } },
      )
      .exec();
    return { modifiedCount: result.modifiedCount };
  }

  // User'ning o'qilmagan bildirishnomalari soni (faqat o'ziniki: memberId = member._id). { memberId } index'i ishlatiladi.
  public async countUnread(member: Member): Promise<{ count: number }> {
    const count = await this.notificationModel
      .countDocuments({
        memberId: shapeIntoMongooseObjectId(member._id),
        isRead: false,
      })
      .exec();
    return { count };
  }
}

export default NotificationService;
