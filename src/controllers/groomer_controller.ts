// GROOMER CONTROLLER (SPA / React): groomerlar uchun HTTP qatlami. Login kerak emas (ochiq ma'lumot).
// Har bir funksiya try/catch: Errors bo'lsa o'sha code bilan, boshqa xato bo'lsa standart 500 bilan javob qaytaradi.
import { Request, Response } from "express";
import { T } from "../libs/types/common";
import GroomerService from "../models/Groomer.service";
import Errors, { HttpCode } from "../libs/Errors";

const groomerService = new GroomerService();
// Barcha handler'lar shu objectga metod sifatida qo'shiladi va router'da groomerController.xxx ko'rinishida ishlatiladi.
const groomerController: T = {};

// GET /groomer/all -> ACTIVE groomerlar ro'yxati (workDays, workStart, workEnd bilan).
groomerController.getGroomers = async (req: Request, res: Response) => {
  try {
    console.log("getGroomers");
    const result = await groomerService.getGroomers();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error getGroomers ", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default groomerController;
