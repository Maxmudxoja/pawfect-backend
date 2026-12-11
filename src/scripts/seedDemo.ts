// DEMO SEED SKRIPTI: portfolio uchun haqiqiyga o'xshash katalog, a'zolar, pet'lar va tarix (buyurtmalar, bronlar, ko'rishlar).
// Ishga tushirish:
//   npm run seed:demo            -> DRY RUN: nima yaratilishini sanab ko'rsatadi, bazaga hech narsa yozmaydi
//   npm run seed:demo -- --yes   -> haqiqatan yozadi
//   npm run seed:demo -- --reset          -> DRY RUN: demo a'zolarning nima o'chirilishi va keyin nima yaratilishi ko'rsatiladi
//   npm run seed:demo -- --reset --yes    -> demo a'zolarning (DEMO_MEMBER_NICKS) barcha ma'lumotini o'chiradi va demo'ni qaytadan yaratadi
// Oldin `npm run seed` ishlagan bo'lishi kerak (xizmatlar va groomerlar).
//
// Idempotent: qayta ishga tushirilsa dublikat yaratmaydi —
//   mahsulot: productName + productWeightKg bo'yicha, a'zo: nick bo'yicha, pet: egasi + ism bo'yicha;
//   buyurtma tarixi: a'zoda birorta buyurtma bo'lsa o'tkazib yuboriladi; bron tarixi: pet'da birorta bron bo'lsa o'tkaziladi;
//   ko'rishlar: ProductService.getProduct o'zi bir a'zo/bir mahsulot uchun faqat bir marta sanaydi;
//   kelajakdagi bron: pet'da kelajakdagi BOOKED bron bo'lsa yaratilmaydi.
// Mavjud ma'lumotga tegmaydi: admin, haqiqiy user'lar va "pftest" user'larning hujjatlari o'zgartirilmaydi.
// --reset faqat demo akkauntlarni o'chiradi (nick DEMO_MEMBER_NICKS da, telefoni demo telefoni, turi USER):
//   ularning pets, bookings (+ bookingSlots), orders (+ orderItems), views, notifications va demo rasmlari.
//   Mahsulotlar o'chirilmaydi (boshqa user'lar ham sotib olgan / ko'rgan bo'lishi mumkin): o'chirilgan to'langan buyurtmalar
//   miqdori stockka qaytariladi, o'chirilgan ko'rishlar productViews dan ayiriladi — qayta yaratilganda yana o'sha holatga keladi.
// Nick demo ro'yxatida bo'lsa-yu telefoni demo telefoniga mos kelmasa — bu boshqa odamning akkaunti, o'tkazib yuboriladi.
//
// Ballar qo'lda yozilmaydi: haqiqiy service'lar ishlatiladi —
//   OrderService.createOrder -> updateOrder(PROCESS) (+1 ball, stock kamayadi) -> updateOrder(FINISH);
//   o'tgan bronlar createBooking qadamlarini takrorlab yoziladi (createBooking o'tgan vaqtni qabul qilmaydi),
//   so'ng BookingService.updateBookingStatusByAdmin: CHECKED_IN -> DONE (+1 ball, groomer izohi petCareNotes ga).
// Tarix sanalari o'tmishga surilganda faqat createdAt/updatedAt o'zgaradi (bron vaqti startAt esa boshidan o'tmishda).

// dotenv .env dagi MONGO_URL ni process.env ga yuklaydi (eng birinchi chaqiriladi).
import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import MemberModel from "../schema/Member_model";
import PetModel from "../schema/Pet_model";
import ProductModel from "../schema/Product_model";
import OrderModel from "../schema/Order_model";
import OrderItemModel from "../schema/Orderitem_model";
import BookingModel from "../schema/Booking_model";
import BookingSlotModel from "../schema/BookingSlot_model";
import ServiceModel from "../schema/Service_model";
import GroomerModel from "../schema/Groomer_model";
import ViewModel from "../schema/View_model";
import MemberService from "../models/Member.service";
import PetService from "../models/Pet.service";
import OrderService from "../models/Order.service";
import ProductService from "../models/Product.service";
import BookingService from "../models/Booking.service";
import Errors from "../libs/Errors";
import { Member } from "../libs/types/member";
import { Pet } from "../libs/types/pet";
import { Groomer, Service } from "../libs/types/service";
import { MemberType } from "../libs/enums/member_enum";
import { PetSpecies, PetSize, PetStatus } from "../libs/enums/pet_enum";
import { ProductStatus, ProductTarget } from "../libs/enums/product_enum";
import { OrderStatus } from "../libs/enums/order_enum";
import { BookingStatus, SLOT_MINUTES } from "../libs/enums/booking_enum";
import { ViewGroup } from "../libs/enums/view_enum";
import NotificationModel from "../schema/Notification_model";
import { GroomerStatus } from "../libs/enums/service_enum";
import {
  DAY_MS,
  MINUTE_MS,
  addDays,
  hhmmToMinutes,
  kstDate,
  minutesToHhmm,
  todayKst,
  weekdayOf,
} from "../libs/utils/kst";
import {
  CAT_GROOMER_NOTES,
  DEMO_MEMBERS,
  DEMO_MEMBER_NICKS,
  DEMO_PASSWORD,
  DEMO_PRODUCTS,
  DOG_GROOMER_NOTES,
  DemoMember,
  DemoPet,
  DemoProduct,
  MEMBER_REQUESTS,
} from "./demoData";

const DRY_RUN = !process.argv.includes("--yes");
const RESET = process.argv.includes("--reset");
const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "assets", "demo");

const memberService = new MemberService();
const petService = new PetService();
const orderService = new OrderService();
const productService = new ProductService();
const bookingService = new BookingService();

// Natija hisoblagichlari (dry run'da "yaratiladi" ma'nosida).
const count = {
  products: 0,
  members: 0,
  pets: 0,
  vaccinations: 0,
  orders: 0,
  pastBookings: 0,
  futureBookings: 0,
  views: 0,
  skipped: [] as string[],
};

/** Yordamchi funksiyalar */

// Satrdan barqaror (deterministik) tasodifiy sonlar generatori: har ishga tushirishda bir xil reja chiqadi.
function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ro'yxatdan tasodifiy element.
function pick<X>(list: X[], random: () => number): X {
  return list[Math.floor(random() * list.length)];
}

// assets/demo/<sub>/<file> ni uploads/<dir>/demo-<name> ga nusxalaydi (bor bo'lsa tegmaydi) va bazadagi yo'lni qaytaradi.
function copyDemoImage(sub: string, file: string, dir: string, name: string): string {
  const from = path.join(ASSETS_DIR, sub, file);
  if (!fs.existsSync(from)) throw new Error(`Demo image not found: ${from}`);
  const relative = `uploads/${dir}/demo-${name}`;
  const to = path.join(ROOT, relative);
  if (!DRY_RUN && !fs.existsSync(to)) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  return relative;
}

// Kompyuterda o'qiladigan nom: "Lamb & Brown Rice" -> "lamb-brown-rice".
function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Xatoni qisqa matnga aylantiradi (Errors bo'lsa uning xabari).
function errorText(err: unknown): string {
  return err instanceof Errors ? `${err.code} ${err.message}` : (err as Error)?.message ?? String(err);
}

// Mahsulot kimga mos: itga ALL/DOG, mushukka ALL/CAT.
function fitsSpecies(product: DemoProduct, species: Set<PetSpecies>): boolean {
  if (product.productTarget === ProductTarget.ALL) return true;
  return species.has(product.productTarget as unknown as PetSpecies);
}

/** Reja (bazaga bog'liq emas, deterministik) */

interface PlannedOrder {
  daysAgo: number;
  items: { key: string; qty: number }[];
  finalStatus: OrderStatus; // FINISH, PROCESS (yo'lda) yoki PAUSE (savatda, to'lanmagan)
}

// A'zoning buyurtma tarixi rejasi: paidOrders ta to'langan buyurtma ~150 kun ichida tarqatiladi.
// "demo" akkauntida oxirgi to'langan buyurtma hali yetkazilmoqda (PROCESS) va bitta to'lanmagan savat (PAUSE) bor.
function planOrders(member: DemoMember): PlannedOrder[] {
  const random = rng(`orders:${member.memberNick}`);
  const species = new Set(member.pets.map((p) => p.petSpecies));
  const candidates = DEMO_PRODUCTS.filter((p) => fitsSpecies(p, species));
  const orders: PlannedOrder[] = [];
  for (let i = 0; i < member.paidOrders; i++) {
    const span = 140 / Math.max(member.paidOrders, 1);
    const daysAgo = Math.round(150 - i * span - random() * 4);
    const size = 1 + Math.floor(random() * 3);
    const keys = new Set<string>();
    while (keys.size < size) keys.add(pick(candidates, random).key);
    orders.push({
      daysAgo: Math.max(daysAgo, 4),
      items: [...keys].map((key) => ({
        key,
        qty: key.endsWith("Kibble") || key === "salmonCat" || key === "foamBalls" ? 1 + Math.floor(random() * 2) : 1,
      })),
      finalStatus: OrderStatus.FINISH,
    });
  }
  if (member.memberNick === "demo") {
    const last = orders[orders.length - 1];
    if (last) {
      last.daysAgo = 2;
      last.finalStatus = OrderStatus.PROCESS;
    }
    orders.push({
      daysAgo: 0,
      items: [
        { key: "liverBites", qty: 1 },
        { key: "foamBalls", qty: 2 },
      ],
      finalStatus: OrderStatus.PAUSE,
    });
  }
  return orders;
}

// Hamma a'zolar tarixida to'lanadigan (stockni kamaytiradigan) miqdor, mahsulot bo'yicha.
function plannedConsumption(): Map<string, number> {
  const total = new Map<string, number>();
  for (const member of DEMO_MEMBERS)
    for (const order of planOrders(member)) {
      if (order.finalStatus === OrderStatus.PAUSE) continue;
      for (const item of order.items) total.set(item.key, (total.get(item.key) ?? 0) + item.qty);
    }
  return total;
}

/** 0) --reset: demo a'zolar ma'lumotini o'chirish */

// Demo akkauntlarning barcha ma'lumotini o'chiradi (dry run'da faqat sanaydi va ko'rsatadi).
// Nick ro'yxatda bo'lsa-yu telefoni demo telefoniga mos kelmasa — bu boshqa odam, unga tegilmaydi.
async function resetDemo(): Promise<void> {
  const phones = new Map(DEMO_MEMBERS.map((m) => [m.memberNick, m.memberPhone]));
  const candidates = await MemberModel.find({ memberNick: { $in: DEMO_MEMBER_NICKS }, memberType: MemberType.USER })
    .lean<Member[]>()
    .exec();
  const members = candidates.filter((m) => phones.get(m.memberNick) === m.memberPhone);
  for (const m of candidates)
    if (!members.includes(m)) count.skipped.push(`${m.memberNick} (telefoni demo emas — o'chirilmadi)`);
  const memberIds = members.map((m) => m._id);

  const pets = await PetModel.find({ ownerId: { $in: memberIds } }).select({ petImage: 1 }).lean<Pet[]>().exec();
  const petIds = pets.map((p) => p._id);
  const bookingIds = (
    await BookingModel.find({ $or: [{ memberId: { $in: memberIds } }, { petId: { $in: petIds } }] })
      .select({ _id: 1 })
      .lean()
      .exec()
  ).map((b) => b._id);
  const orders = await OrderModel.find({ memberId: { $in: memberIds } }).select({ orderStatus: 1 }).lean().exec();
  const orderIds = orders.map((o) => o._id);
  const paidOrderIds = orders
    .filter((o: any) => o.orderStatus === OrderStatus.PROCESS || o.orderStatus === OrderStatus.FINISH)
    .map((o) => o._id);

  // To'langan buyurtmalarda stockdan ayrilgan miqdor (mahsulot bo'yicha) — qaytariladi.
  const restock = await OrderItemModel.aggregate([
    { $match: { orderId: { $in: paidOrderIds } } },
    { $group: { _id: "$productId", qty: { $sum: "$itemQuantity" } } },
  ]).exec();
  // Mahsulot ko'rishlari (mahsulot bo'yicha) — productViews dan ayiriladi.
  const viewCounts = await ViewModel.aggregate([
    { $match: { memberId: { $in: memberIds }, viewGroup: ViewGroup.PRODUCT } },
    { $group: { _id: "$viewRefId", n: { $sum: 1 } } },
  ]).exec();

  const counts = {
    members: members.length,
    pets: pets.length,
    bookings: bookingIds.length,
    bookingSlots: await BookingSlotModel.countDocuments({ bookingId: { $in: bookingIds } }).exec(),
    orders: orderIds.length,
    orderItems: await OrderItemModel.countDocuments({ orderId: { $in: orderIds } }).exec(),
    views: await ViewModel.countDocuments({ memberId: { $in: memberIds } }).exec(),
    notifications: await NotificationModel.countDocuments({ memberId: { $in: memberIds } }).exec(),
  };
  // Faqat demo nusxalari (uploads/<papka>/demo-...) o'chiriladi; boshqa rasmlarga tegilmaydi.
  const images = [...members.map((m) => m.memberImage), ...pets.map((p) => p.petImage)].filter(
    (img): img is string => typeof img === "string" && /^uploads\/(members|pets)\/demo-[^/]+$/.test(img),
  );

  const verb = DRY_RUN ? "o'chiriladi" : "o'chirildi";
  console.log(`--reset: demo a'zolar ${verb}: ${members.map((m) => m.memberNick).join(", ") || "-"}`);
  console.log(
    `  ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(", ")}, rasmlar: ${images.length}`,
  );
  console.log(
    `  stock qaytariladi: ${restock.length} mahsulotga jami ${restock.reduce((sum, r) => sum + r.qty, 0)} dona; ` +
      `productViews kamayadi: ${viewCounts.length} mahsulotda jami ${viewCounts.reduce((sum, v) => sum + v.n, 0)}\n`,
  );
  if (DRY_RUN || !members.length) return;

  for (const item of restock)
    await ProductModel.updateOne({ _id: item._id }, { $inc: { productLeftCount: item.qty } }).exec();
  for (const view of viewCounts)
    await ProductModel.updateOne({ _id: view._id }, [
      { $set: { productViews: { $max: [0, { $subtract: ["$productViews", view.n] }] } } },
    ]).exec();
  await BookingSlotModel.deleteMany({ bookingId: { $in: bookingIds } }).exec();
  await BookingModel.deleteMany({ _id: { $in: bookingIds } }).exec();
  await OrderItemModel.deleteMany({ orderId: { $in: orderIds } }).exec();
  await OrderModel.deleteMany({ _id: { $in: orderIds } }).exec();
  await ViewModel.deleteMany({ memberId: { $in: memberIds } }).exec();
  await NotificationModel.deleteMany({ memberId: { $in: memberIds } }).exec();
  await PetModel.deleteMany({ _id: { $in: petIds } }).exec();
  await MemberModel.deleteMany({ _id: { $in: memberIds } }).exec();
  for (const image of images) {
    const file = path.join(ROOT, image);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

/** 1) Mahsulotlar */

// Demo mahsulotlarni yaratadi (bor bo'lsa tegmaydi). Boshlang'ich stock = maqsad stock + tarixda sotiladigan miqdor.
// Qaytaradi: key -> mahsulot _id (dry run'da yangi mahsulot uchun null).
async function seedProducts(): Promise<Map<string, mongoose.Types.ObjectId | null>> {
  const consumption = plannedConsumption();
  const ids = new Map<string, mongoose.Types.ObjectId | null>();
  for (const product of DEMO_PRODUCTS) {
    const existing = await ProductModel.findOne({
      productName: product.productName,
      productWeightKg: product.productWeightKg ?? null,
    })
      .select({ _id: 1 })
      .lean()
      .exec();
    if (existing) {
      ids.set(product.key, existing._id as mongoose.Types.ObjectId);
      continue;
    }
    count.products++;
    if (DRY_RUN) {
      ids.set(product.key, null);
      continue;
    }
    const images = product.images.map((file, index) =>
      copyDemoImage("products", file, "products", `${slug(product.productName)}-${index + 1}.webp`),
    );
    const created = await productService.createNewProduct({
      productStatus: ProductStatus.PROCESS,
      productCollection: product.productCollection,
      productTarget: product.productTarget,
      productBrand: product.productBrand,
      productName: product.productName,
      productPrice: product.productPrice,
      productLeftCount: product.productLeftCount + (consumption.get(product.key) ?? 0),
      productWeightKg: product.productWeightKg,
      productDesc: product.productDesc,
      productImages: images,
    });
    ids.set(product.key, created._id as unknown as mongoose.Types.ObjectId);
  }
  return ids;
}

/** 2) A'zolar va pet'lar */

interface SeededMember {
  data: DemoMember;
  doc: Member | null; // dry run'da yangi a'zo uchun null
  isNew: boolean;
  pets: { data: DemoPet; doc: Pet | null; isNew: boolean }[];
}

// A'zoni nick bo'yicha topadi yoki MemberService.signup bilan yaratadi. Avatar — pet'ining fotosi.
async function seedMember(data: DemoMember): Promise<SeededMember | null> {
  const existing = await MemberModel.findOne({ memberNick: data.memberNick }).lean<Member>().exec();
  if (existing) {
    if (existing.memberPhone !== data.memberPhone || existing.memberType !== MemberType.USER) {
      count.skipped.push(`${data.memberNick} (nick band — demo akkaunt emas, tegilmadi)`);
      return null;
    }
    // --reset dry run: bu a'zo o'chiriladi deb hisoblanadi, shuning uchun u va uning tarixi "yaratiladi" qatorida sanaladi.
    if (RESET && DRY_RUN) {
      count.members++;
      return { data, doc: null, isNew: true, pets: [] };
    }
    return { data, doc: existing, isNew: false, pets: [] };
  }
  const phoneOwner = await MemberModel.exists({ memberPhone: data.memberPhone }).exec();
  if (phoneOwner) {
    count.skipped.push(`${data.memberNick} (telefon ${data.memberPhone} band — o'tkazib yuborildi)`);
    return null;
  }
  count.members++;
  if (DRY_RUN) return { data, doc: null, isNew: true, pets: [] };

  const memberImage = copyDemoImage("avatars", data.avatar, "members", `${data.memberNick}.webp`);
  const doc = await memberService.signup({
    memberType: MemberType.USER,
    memberNick: data.memberNick,
    memberPhone: data.memberPhone,
    memberPassword: DEMO_PASSWORD,
    memberAddress: data.memberAddress,
    memberDesc: data.memberDesc,
    memberImage,
  });
  return { data, doc, isNew: true, pets: [] };
}

// Pet'ni (egasi + ism, ACTIVE) topadi yoki PetService.createPet bilan yaratib, emlashlarini addVaccination bilan qo'shadi.
async function seedPets(member: SeededMember): Promise<void> {
  for (const data of member.data.pets) {
    const existing = member.doc
      ? await PetModel.findOne({
          ownerId: member.doc._id,
          petName: data.petName,
          petStatus: PetStatus.ACTIVE,
        })
          .lean<Pet>()
          .exec()
      : null;
    if (existing) {
      member.pets.push({ data, doc: existing, isNew: false });
      continue;
    }
    count.pets++;
    count.vaccinations += data.vaccinations.length;
    if (DRY_RUN || !member.doc) {
      member.pets.push({ data, doc: null, isNew: true });
      continue;
    }
    const petImage = copyDemoImage(
      "pets",
      data.image,
      "pets",
      `${member.data.memberNick}-${slug(data.petName)}.webp`,
    );
    let pet = await petService.createPet(member.doc, {
      petName: data.petName,
      petSpecies: data.petSpecies,
      petBreed: data.petBreed,
      petSize: data.petSize,
      petGender: data.petGender,
      petNeutered: data.petNeutered,
      petBirthDate: new Date(`${data.petBirthDate}T00:00:00+09:00`),
      petWeightKg: data.petWeightKg,
      petImage,
      petAllergies: data.petAllergies ?? [],
    });
    for (const vaccination of data.vaccinations) {
      const nextDueAt = new Date(Date.now() + vaccination.dueInDays * DAY_MS);
      pet = await petService.addVaccination(member.doc, String(pet._id), {
        vaccineName: vaccination.vaccineName,
        vaccinatedAt: new Date(nextDueAt.getTime() - 365 * DAY_MS),
        nextDueAt,
      });
    }
    member.pets.push({ data, doc: pet, isNew: true });
  }
}

/** 3) Buyurtma tarixi */

// Buyurtma vaqti: kun ichida 9:00–21:59 (KST) oralig'ida.
function orderTime(daysAgo: number, random: () => number): Date {
  const date = addDays(todayKst(), -daysAgo);
  return kstDate(date, 9 * 60 + Math.floor(random() * 13) * 60 + Math.floor(random() * 2) * 30);
}

// Rejadagi buyurtmalarni haqiqiy OrderService orqali yaratadi: createOrder -> PROCESS (to'lov, +1 ball) -> FINISH.
// So'ng createdAt/updatedAt o'tmishga suriladi. A'zoda birorta buyurtma bo'lsa (oldingi ishga tushirish) — o'tkaziladi.
async function seedOrders(member: SeededMember, productIds: Map<string, mongoose.Types.ObjectId | null>): Promise<void> {
  if (member.doc && !member.isNew) {
    const hasOrders = await OrderModel.exists({ memberId: member.doc._id }).exec();
    if (hasOrders) return;
  }
  const plan = planOrders(member.data);
  count.orders += plan.length;
  if (DRY_RUN || !member.doc) return;

  const random = rng(`order-times:${member.data.memberNick}`);
  for (const planned of plan) {
    try {
      const order = await orderService.createOrder(
        member.doc,
        planned.items.map((item) => ({
          productId: String(productIds.get(item.key)),
          itemQuantity: item.qty,
        })),
      );
      const orderId = String(order._id);
      if (planned.finalStatus !== OrderStatus.PAUSE)
        await orderService.updateOrder(member.doc, { orderId, orderStatus: OrderStatus.PROCESS });
      if (planned.finalStatus === OrderStatus.FINISH)
        await orderService.updateOrder(member.doc, { orderId, orderStatus: OrderStatus.FINISH });

      if (planned.daysAgo > 0) {
        const createdAt = orderTime(planned.daysAgo, random);
        const updatedAt =
          planned.finalStatus === OrderStatus.FINISH
            ? new Date(createdAt.getTime() + 2 * DAY_MS)
            : new Date(createdAt.getTime() + 40 * MINUTE_MS);
        await OrderModel.collection.updateOne({ _id: order._id as any }, { $set: { createdAt, updatedAt } });
        await OrderItemModel.collection.updateMany(
          { orderId: order._id as any },
          { $set: { createdAt, updatedAt: createdAt } },
        );
      }
    } catch (err) {
      count.orders--;
      count.skipped.push(`${member.data.memberNick}: order (${errorText(err)})`);
    }
  }
}

/** 4) Bron tarixi (o'tgan) */

interface ServicesByKind {
  full: Service;
  hygiene: Service;
  bath: Service;
  nail: Service;
}

// Bitta o'tgan bron: createBooking ning 3-4, 7-8 qadamlari (narx/davomiylik service'dan, groomer ish vaqti tekshiruvi,
// 30 daqiqalik slotlar). Groomer yoki pet slotlari band bo'lsa keyingi vaqt / groomer / kun sinaladi.
async function insertPastBooking(
  member: Member,
  pet: Pet,
  service: Service,
  groomers: Groomer[],
  date: string,
  random: () => number,
): Promise<{ _id: mongoose.Types.ObjectId; startAt: Date; endAt: Date } | null> {
  const { price: bookingPrice, durationMin: bookingDurationMin } = service.servicePricing[pet.petSize];
  const firstMinute = 10 * 60 + Math.floor(random() * 12) * SLOT_MINUTES;
  for (let shift = 0; shift < 7; shift++) {
    const day = addDays(date, -shift);
    const startIndex = Math.floor(random() * groomers.length);
    for (let g = 0; g < groomers.length; g++) {
      const groomer = groomers[(startIndex + g) % groomers.length];
      if (!groomer.workDays.includes(weekdayOf(day))) continue;
      for (let t = 0; t < 18; t++) {
        const minutes = firstMinute + ((t * SLOT_MINUTES) % (9 * 60));
        if (minutes < hhmmToMinutes(groomer.workStart)) continue;
        if (minutes + bookingDurationMin > hhmmToMinutes(groomer.workEnd)) continue;
        const startAt = kstDate(day, minutes);
        const endAt = new Date(startAt.getTime() + bookingDurationMin * MINUTE_MS);
        if (endAt.getTime() > Date.now() - DAY_MS) continue;
        const slotStarts: Date[] = [];
        for (let offset = 0; offset < bookingDurationMin; offset += SLOT_MINUTES)
          slotStarts.push(new Date(startAt.getTime() + offset * MINUTE_MS));
        const busy = await BookingSlotModel.exists({
          $or: [
            { groomerId: groomer._id, slotStart: { $in: slotStarts } },
            { petId: pet._id, slotStart: { $in: slotStarts } },
          ],
        }).exec();
        if (busy) continue;

        const booking = await BookingModel.create({
          memberId: member._id,
          petId: pet._id,
          serviceId: service._id,
          groomerId: groomer._id,
          startAt,
          endAt,
          petSizeAtBooking: pet.petSize,
          bookingPrice,
          bookingDurationMin,
        });
        try {
          await BookingSlotModel.insertMany(
            slotStarts.map((slotStart) => ({
              groomerId: groomer._id,
              slotStart,
              bookingId: booking._id,
              petId: pet._id,
            })),
          );
        } catch (err: any) {
          await BookingSlotModel.deleteMany({ bookingId: booking._id }).exec();
          await BookingModel.deleteOne({ _id: booking._id }).exec();
          if (err?.code === 11000) continue;
          throw err;
        }
        return { _id: booking._id as mongoose.Types.ObjectId, startAt, endAt };
      }
    }
  }
  return null;
}

// Pet'ning o'tgan bronlari: doneBookings ta DONE (har ~3-4 haftada, eng eskisidan boshlab), groomer izohi bilan.
// Qo'shimcha: yuzu_meow'da bitta NO_SHOW, sori_cat_club'da bitta admin bekor qilgan (CANCELLED) bron — ball bermaydi.
// Pet'da birorta bron bo'lsa (oldingi ishga tushirish) — o'tkaziladi.
async function seedPastBookings(
  member: SeededMember,
  services: ServicesByKind,
  groomers: Groomer[],
): Promise<void> {
  for (const pet of member.pets) {
    if (pet.doc && !pet.isNew) {
      const hasBookings = await BookingModel.exists({ petId: pet.doc._id }).exec();
      if (hasBookings) continue;
    }
    const isCat = pet.data.petSpecies === PetSpecies.CAT;
    const extra: BookingStatus[] = [];
    if (member.data.memberNick === "yuzu_meow") extra.push(BookingStatus.NO_SHOW);
    if (member.data.memberNick === "sori_cat_club") extra.push(BookingStatus.CANCELLED);
    const total = pet.data.doneBookings + extra.length;
    count.pastBookings += total;
    if (DRY_RUN || !pet.doc || !member.doc || total === 0) continue;

    const random = rng(`bookings:${member.data.memberNick}:${pet.data.petName}`);
    const notes = isCat ? CAT_GROOMER_NOTES : DOG_GROOMER_NOTES;
    const interval = isCat ? 35 : 24;
    // Eng eskisidan yangisiga: petCareNotes oxirgi (eng yangi) tashrif izohi bilan qoladi.
    for (let k = total - 1; k >= 0; k--) {
      const status = k < extra.length ? extra[k] : BookingStatus.DONE;
      const daysAgo = 6 + k * interval + Math.floor(random() * 5);
      const service = isCat
        ? k % 2 === 0 ? services.hygiene : services.nail
        : pet.data.petSize === PetSize.LARGE
          ? k % 2 === 0 ? services.bath : services.full
          : k % 3 === 2 ? services.bath : services.full;
      try {
        const booking = await insertPastBooking(
          member.doc,
          pet.doc,
          service,
          groomers,
          addDays(todayKst(), -daysAgo),
          random,
        );
        if (!booking) {
          count.pastBookings--;
          count.skipped.push(`${member.data.memberNick}/${pet.data.petName}: no free past slot`);
          continue;
        }
        const bookingId = String(booking._id);
        if (status === BookingStatus.DONE) {
          await bookingService.updateBookingStatusByAdmin({ bookingId, bookingStatus: BookingStatus.CHECKED_IN });
          await bookingService.updateBookingStatusByAdmin({
            bookingId,
            bookingStatus: BookingStatus.DONE,
            groomerNote: pick(notes, random),
          });
        } else {
          await bookingService.updateBookingStatusByAdmin({ bookingId, bookingStatus: status });
        }
        await BookingModel.collection.updateOne(
          { _id: booking._id },
          {
            $set: {
              createdAt: new Date(booking.startAt.getTime() - (3 + Math.floor(random() * 6)) * DAY_MS),
              updatedAt: status === BookingStatus.CANCELLED ? new Date(booking.startAt.getTime() - DAY_MS) : booking.endAt,
            },
          },
        );
      } catch (err) {
        count.pastBookings--;
        count.skipped.push(`${member.data.memberNick}/${pet.data.petName}: past booking (${errorText(err)})`);
      }
    }
  }
}

/** 5) Ko'rishlar (Popular bo'limi uchun) */

// Har demo a'zo mahsulotni popularity ehtimoli bilan (va o'zi sotib olganlarini doim) "ochadi":
// ProductService.getProduct view yozadi va productViews +1 qiladi — bir a'zo/bir mahsulot faqat bir marta sanaladi.
async function seedViews(members: SeededMember[], productIds: Map<string, mongoose.Types.ObjectId | null>): Promise<void> {
  for (const member of members) {
    const bought = new Set(planOrders(member.data).flatMap((o) => o.items.map((i) => i.key)));
    const species = new Set(member.data.pets.map((p) => p.petSpecies));
    for (const product of DEMO_PRODUCTS) {
      const random = rng(`view:${member.data.memberNick}:${product.key}`);
      const chance = fitsSpecies(product, species) ? product.popularity : product.popularity * 0.3;
      if (!bought.has(product.key) && random() >= chance) continue;
      const productId = productIds.get(product.key);
      if (!member.doc || !productId) {
        count.views++;
        continue;
      }
      const seen = await ViewModel.exists({
        memberId: member.doc._id,
        viewRefId: productId,
        viewGroup: ViewGroup.PRODUCT,
      }).exec();
      if (seen) continue;
      count.views++;
      if (DRY_RUN) continue;
      try {
        await productService.getProduct(member.doc._id, String(productId));
      } catch (err) {
        count.views--;
        count.skipped.push(`${member.data.memberNick}: view ${product.key} (${errorText(err)})`);
      }
    }
  }
}

/** 6) Kelajakdagi bronlar (admin jadvali bo'sh ko'rinmasin) */

// Kelajakdagi BOOKED bronlar rejasi: kun (bugundan keyin), afzal vaqt, xizmat turi.
const FUTURE_BOOKINGS: { nick: string; pet: string; kind: keyof ServicesByKind; day: number; time: string }[] = [
  { nick: "nabi_and_me", pet: "Nabi", kind: "nail", day: 0, time: "17:00" },
  { nick: "mochi_mom", pet: "Mochi", kind: "full", day: 1, time: "11:00" },
  { nick: "bori_walks", pet: "Bori", kind: "bath", day: 1, time: "14:00" },
  { nick: "demo", pet: "Latte", kind: "full", day: 2, time: "10:30" },
  { nick: "kongi_house", pet: "Kongi", kind: "bath", day: 2, time: "15:00" },
  { nick: "tteok_cat", pet: "Injeolmi", kind: "nail", day: 3, time: "12:00" },
  { nick: "coco_seoul", pet: "Choco", kind: "hygiene", day: 3, time: "16:30" },
  { nick: "hodu_daddy", pet: "Hodu", kind: "full", day: 4, time: "13:00" },
  { nick: "gaeul_and_ruby", pet: "Gaeul", kind: "bath", day: 5, time: "11:30" },
];

// Haqiqiy BookingService.createBooking bilan (barcha tekshiruvlar: vaqt to'ri, ish vaqti, band slotlar).
// Afzal kun/vaqt band yoki groomer ishlamasa — keyingi groomer, keyingi vaqt, keyingi kun sinaladi.
async function seedFutureBookings(
  members: SeededMember[],
  services: ServicesByKind,
  groomers: Groomer[],
): Promise<void> {
  for (const [index, spec] of FUTURE_BOOKINGS.entries()) {
    const member = members.find((m) => m.data.memberNick === spec.nick);
    const pet = member?.pets.find((p) => p.data.petName === spec.pet);
    if (!member || !pet) continue;
    if (pet.doc) {
      const upcoming = await BookingModel.exists({
        petId: pet.doc._id,
        bookingStatus: BookingStatus.BOOKED,
        startAt: { $gt: new Date() },
      }).exec();
      if (upcoming) continue;
    }
    count.futureBookings++;
    if (DRY_RUN || !member.doc || !pet.doc) continue;

    let created = false;
    for (let d = 0; d < 7 && !created; d++) {
      const date = addDays(todayKst(), spec.day + d);
      for (let g = 0; g < groomers.length && !created; g++) {
        const groomer = groomers[(index + g) % groomers.length];
        for (let t = 0; t < 8 && !created; t++) {
          const minutes = hhmmToMinutes(spec.time) + t * SLOT_MINUTES;
          try {
            await bookingService.createBooking(member.doc, {
              petId: String(pet.doc._id),
              serviceId: String(services[spec.kind]._id),
              groomerId: String(groomer._id),
              startAt: `${date}T${minutesToHhmm(minutes)}:00+09:00`,
              memberRequest: MEMBER_REQUESTS[index % MEMBER_REQUESTS.length] || undefined,
            });
            created = true;
          } catch (err) {
            if (!(err instanceof Errors)) throw err;
          }
        }
      }
    }
    if (!created) {
      count.futureBookings--;
      count.skipped.push(`${spec.nick}/${spec.pet}: no free future slot`);
    }
  }
}

/** Asosiy funksiya */

// Xizmatlarni nomidagi koreyscha so'z bo'yicha topadi (seed.ts dagi nomlar). Topilmasa — avval `npm run seed` kerak.
async function loadServices(): Promise<ServicesByKind> {
  const find = async (prefix: string) => {
    const service = await ServiceModel.findOne({ serviceName: { $regex: `^${prefix}` } }).lean<Service>().exec();
    if (!service) throw new Error(`Service "${prefix}..." not found — run \`npm run seed\` first`);
    return service;
  };
  return {
    full: await find("전체 미용"),
    hygiene: await find("위생 미용"),
    bath: await find("목욕"),
    nail: await find("발톱"),
  };
}

// Ulanadi -> reja bo'yicha yaratadi (yoki dry run'da sanaydi) -> hisobot -> ulanishni yopadi.
async function main() {
  await mongoose.connect(process.env.MONGO_URL as string, {});
  console.log(DRY_RUN ? "DRY RUN — bazaga hech narsa yozilmaydi (yozish uchun: npm run seed:demo -- --yes)\n" : "");
  try {
    const services = await loadServices();
    const groomers = await GroomerModel.find({ groomerStatus: GroomerStatus.ACTIVE }).sort({ groomerName: 1 }).lean<Groomer[]>().exec();
    if (!groomers.length) throw new Error("No active groomers — run `npm run seed` first");

    // --reset: xizmatlar va groomerlar borligi tekshirilgandan KEYIN demo a'zolarning ma'lumoti o'chiriladi,
    // keyin demo odatdagidek qaytadan yaratiladi (o'chirib, yarata olmay qolish holati bo'lmasin).
    if (RESET) await resetDemo();

    const productIds = await seedProducts();

    const members: SeededMember[] = [];
    for (const data of DEMO_MEMBERS) {
      const member = await seedMember(data);
      if (!member) continue;
      await seedPets(member);
      members.push(member);
    }
    for (const member of members) await seedOrders(member, productIds);
    for (const member of members) await seedPastBookings(member, services, groomers);
    await seedViews(members, productIds);
    await seedFutureBookings(members, services, groomers);

    const verb = DRY_RUN ? "yaratiladi" : "yaratildi";
    console.log(`\nMahsulotlar ${verb}: ${count.products} (jami demo: ${DEMO_PRODUCTS.length})`);
    console.log(`A'zolar ${verb}: ${count.members} (jami demo: ${DEMO_MEMBERS.length})`);
    console.log(`Pet'lar ${verb}: ${count.pets}, emlash yozuvlari: ${count.vaccinations}`);
    console.log(`Buyurtmalar ${verb}: ${count.orders}`);
    console.log(`O'tgan bronlar ${verb}: ${count.pastBookings}`);
    console.log(`Kelajakdagi bronlar ${verb}: ${count.futureBookings}`);
    console.log(`Mahsulot ko'rishlari ${verb}: ${count.views}`);
    if (count.skipped.length) console.log(`O'tkazib yuborildi:\n  - ${count.skipped.join("\n  - ")}`);

    if (!DRY_RUN) {
      const top = await memberService.getTopUsers();
      console.log(`\nTop users (getTopUsers): ${top.map((m) => `${m.memberNick} ${m.memberPoints}`).join(", ")}`);
      const demoTop = await MemberModel.find({ memberNick: { $in: DEMO_MEMBERS.map((m) => m.memberNick) } })
        .sort({ memberPoints: -1 })
        .limit(5)
        .select({ memberNick: 1, memberPoints: 1 })
        .lean()
        .exec();
      console.log(`Top 5 demo a'zo: ${demoTop.map((m: any) => `${m.memberNick} ${m.memberPoints}`).join(", ")}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("ERROR on seed:demo:", err);
  process.exit(1);
});
