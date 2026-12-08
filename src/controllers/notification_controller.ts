// NOTIFICATION CONTROLLER (SPA / React): bildirishnomalar API. Barcha route'lar verifyAuth orqali o'tadi (req.member doim bor).
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { Response } from "express";
import { T } from "../libs/types/common";
import NotificationService from "../models/Notification.service";
import { ExtendedRequest } from "../libs/types/member";
import { NotificationInquiry } from "../libs/types/notification";
import {
  NOTIFICATION_DEFAULT_LIMIT,
  NOTIFICATION_MAX_LIMIT,
} from "../libs/enums/notification_enum";
import Errors, { HttpCode, Message } from "../libs/Errors";

const notificationService = new NotificationService();
const notificationController: T = {};

// GET /notification/my?isRead=true|false&page=&limit= -> shu user'ning bildirishnomalari (yangisi tepada).
// page default 1, limit default 10 (1..50). isRead faqat "true" yoki "false", aks holda 400.
notificationController.getMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMyNotifications");
    const { isRead, page, limit } = req.query;
    const inquiry: NotificationInquiry = {
      page: parsePositiveInt(page, 1, Number.MAX_SAFE_INTEGER),
      limit: parsePositiveInt(
        limit,
        NOTIFICATION_DEFAULT_LIMIT,
        NOTIFICATION_MAX_LIMIT,
      ),
    };
    if (isRead !== undefined) {
      if (isRead !== "true" && isRead !== "false")
        throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
      inquiry.isRead = isRead === "true";
    }

    const result = await notificationService.getMyNotifications(
      req.member,
      inquiry,
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getMyNotifications ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// POST /notification/read -> body: { notificationId } (bittasi) YOKI { all: true } (hammasi). Ikkalasi birga yoki
// hech biri bo'lmasa 400. Faqat o'zining bildirishnomasi; boshqaniki yoki noto'g'ri id -> 404.
notificationController.readNotification = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("readNotification");
    const { notificationId, all } = req.body ?? {};

    if (all === true && notificationId === undefined) {
      const result = await notificationService.markAllAsRead(req.member);
      return res.status(HttpCode.OK).json(result);
    }
    if (notificationId !== undefined && all === undefined) {
      const result = await notificationService.markAsRead(
        req.member,
        notificationId,
      );
      return res.status(HttpCode.OK).json(result);
    }
    throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
  } catch (err) {
    console.log("Error readNotification ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// Query qiymatini musbat butun songa o'giradi: berilmasa default, 1..max oralig'ida bo'lmasa 400.
function parsePositiveInt(value: any, defaultValue: number, max: number) {
  if (value === undefined) return defaultValue;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > max)
    throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);
  return num;
}

export default notificationController;
