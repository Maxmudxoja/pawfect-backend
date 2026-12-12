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
import {
  parseEnumQuery,
  parsePositiveIntQuery,
} from "../libs/utils/queryParams";

const notificationService = new NotificationService();
const notificationController: T = {};

// GET /notification/my?isRead=true|false&page=&limit= -> shu user'ning bildirishnomalari (yangisi tepada).
// page default 1, limit default 10 (1..50). isRead faqat "true" yoki "false". Noto'g'ri qiymat -> 400 INVALID_QUERY.
notificationController.getMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMyNotifications");
    const { isRead, page, limit } = req.query;
    const inquiry: NotificationInquiry = {
      page: parsePositiveIntQuery(page, 1),
      limit: parsePositiveIntQuery(
        limit,
        NOTIFICATION_DEFAULT_LIMIT,
        NOTIFICATION_MAX_LIMIT,
      ),
    };
    const read = parseEnumQuery(isRead, ["true", "false"]);
    if (read) inquiry.isRead = read === "true";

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

// POST /notification/read-all -> shu user'ning BARCHA o'qilmagan bildirishnomalarini isRead = true qiladi.
// Body kerak emas (kelsa ham e'tiborsiz). Faqat o'z bildirishnomalari (memberId = req.member._id). Javob: { modifiedCount }.
notificationController.readAllNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("readAllNotifications");
    const result = await notificationService.markAllAsRead(req.member);
    res.status(HttpCode.OK).json({ modifiedCount: result.modifiedCount });
  } catch (err) {
    console.log("Error readAllNotifications ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// GET /notification/unread-count -> shu user'ning o'qilmagan bildirishnomalari soni: { count }.
// Query/body kerak emas. Faqat o'z bildirishnomalari (memberId = req.member._id), boshqalarniki sanalmaydi.
notificationController.getUnreadCount = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getUnreadCount");
    const result = await notificationService.countUnread(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getUnreadCount ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default notificationController;
