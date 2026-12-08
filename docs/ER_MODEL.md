# Pet Shop — ER Model Konspekti

Burak arxitekturasi asosida qurilgan **pet shop + grooming bron** loyihasining ma'lumotlar modeli.
Backend: Node/Express + TypeScript + Mongoose. Frontend: React + Redux Toolkit (`burak-react` formati).

**Mundarija**
1. [Burak'dan meros olingan standartlar](#1-burakdan-meros-olingan-standartlar)
2. [ER diagramma](#2-er-diagramma)
3. [Collection'lar](#3-collectionlar)
4. [Bog'lanishlar (cardinality)](#4-boglanishlar-cardinality)
5. [Embed yoki reference?](#5-embed-yoki-reference)
6. [Indexlar](#6-indexlar)
7. [Aggregation natijalari (frontend type'lari)](#7-aggregation-natijalari-frontend-typelari)
8. [Frontend Redux state xaritasi](#8-frontend-redux-state-xaritasi)
9. [Ikki router: kim qaysi collection'ga yozadi](#9-ikki-router-kim-qaysi-collectionga-yozadi)

---

## 1. Burak'dan meros olingan standartlar

| Qoida | Burak'dagi misol | Pet shop'dagi misol |
|---|---|---|
| Maydon nomi collection nomi bilan boshlanadi | `memberNick`, `productName` | `petName`, `serviceName`, `groomerName` |
| Enum qiymatlari KATTA harflarda | `ProductStatus.PROCESS` | `BookingStatus.CHECKED_IN` |
| Har bir asosiy collection'da `xxxStatus` | `memberStatus`, `productStatus` | `petStatus`, `serviceStatus`, `bookingStatus` |
| O'chirish = `DELETE` statusi (soft delete) | `MemberStatus.DELETE` | `PetStatus.DELETE` |
| Bog'lanish `ObjectId` + `ref` orqali | `Order.memberId → Member` | `Booking.petId → Pet` |
| `timestamps: true` hamma joyda | `createdAt`, `updatedAt` | xuddi shunday |
| Narx "snapshot" sifatida saqlanadi | `OrderItem.itemPrice` | `Booking.bookingPrice`, `bookingDurationMin` |
| Join `$lookup` aggregation bilan | `getMyOrders` → `orderItems`, `productData` | `getMyBookings` → `petData`, `serviceData`, `groomerData` |
| Collection nomi aniq beriladi | `collection: "orderItems"` | `collection: "bookings"`, `"bookingSlots"` |

**Yangi qoidalar** (Burak'dagi xatolardan saboq):
- Narx, davomiylik va `endAt` **hech qachon clientdan olinmaydi**: server bazadan hisoblaydi.
- Status faqat `BOOKING_TRANSITIONS` jadvalida ruxsat berilgan yo'nalishda o'zgaradi.
- Clientdan kelgan `req.body` bazaga to'g'ridan-to'g'ri yozilmaydi: kerakli maydonlar alohida tanlab olinadi.

---

## 2. ER diagramma

```mermaid
erDiagram
  MEMBER ||--o{ PET : owns
  MEMBER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "sold as"
  MEMBER ||--o{ VIEW : makes
  MEMBER ||--o{ BOOKING : makes
  PET ||--o{ BOOKING : "is groomed in"
  SERVICE ||--o{ BOOKING : "booked as"
  GROOMER ||--o{ BOOKING : performs
  BOOKING ||--|{ BOOKING_SLOT : reserves
  GROOMER ||--o{ BOOKING_SLOT : "time held"

  MEMBER {
    ObjectId _id PK
    string memberType "USER, SHOP"
    string memberStatus "ACTIVE, BLOCK, DELETE"
    string memberNick UK
    string memberPhone UK
    string memberPassword "bcrypt hash"
    string memberAddress
    string memberImage
    number memberPoints
  }
  PET {
    ObjectId _id PK
    ObjectId ownerId FK
    string petStatus "ACTIVE, DELETE"
    string petName
    string petSpecies "DOG, CAT"
    string petBreed
    string petSize "SMALL, MEDIUM, LARGE"
    string petGender "MALE, FEMALE"
    boolean petNeutered
    date petBirthDate
    number petWeightKg
    array petAllergies
    array petVaccinations "embedded"
    string petCareNotes "SHOP only"
  }
  PRODUCT {
    ObjectId _id PK
    string productStatus "PAUSE, PROCESS, DELETE"
    string productCollection "FOOD, SNACK, TOY, CARE, ACCESSORY"
    string productTarget "DOG, CAT, ALL"
    string productName
    string productBrand
    number productPrice
    number productLeftCount
    number productWeightKg
    array productImages
    number productViews
  }
  ORDER {
    ObjectId _id PK
    ObjectId memberId FK
    string orderStatus "PAUSE, PROCESS, FINISH, DELETE"
    number orderTotal
    number orderDelivery
  }
  ORDER_ITEM {
    ObjectId _id PK
    ObjectId orderId FK
    ObjectId productId FK
    number itemQuantity
    number itemPrice "snapshot"
  }
  VIEW {
    ObjectId _id PK
    ObjectId memberId FK
    string viewGroup "PRODUCT, SERVICE"
    ObjectId viewRefId
  }
  SERVICE {
    ObjectId _id PK
    string serviceStatus "ACTIVE, PAUSE, DELETE"
    string serviceCategory "GROOMING, BATH, CARE"
    string serviceName UK
    string serviceDesc
    object servicePricing "price + minutes per size"
  }
  GROOMER {
    ObjectId _id PK
    string groomerStatus "ACTIVE, INACTIVE"
    string groomerName
    string groomerDesc
    array workDays "0-6"
    string workStart "HH:mm"
    string workEnd "HH:mm"
  }
  BOOKING {
    ObjectId _id PK
    ObjectId memberId FK
    ObjectId petId FK
    ObjectId serviceId FK
    ObjectId groomerId FK
    string bookingStatus "BOOKED, CHECKED_IN, DONE, CANCELLED, NO_SHOW"
    date startAt
    date endAt
    string petSizeAtBooking "snapshot"
    number bookingPrice "snapshot"
    number bookingDurationMin "snapshot"
    string memberRequest
    string groomerNote
  }
  BOOKING_SLOT {
    ObjectId _id PK
    ObjectId groomerId FK "unique with slotStart"
    date slotStart "unique with groomerId"
    ObjectId bookingId FK
  }
```

Diagrammani 3 zonaga bo'lib o'qing:

| Zona | Collection'lar | Holati |
|---|---|---|
| 🛒 Do'kon | MEMBER, PRODUCT, ORDER, ORDER_ITEM, VIEW | Burak'dan qayta ishlatiladi, enum'lar almashtirilgan |
| 🐶 Hayvon | PET (+ ichida vaccinations) | Yangi |
| ✂️ Bron | SERVICE, GROOMER, BOOKING, BOOKING_SLOT | Yangi, loyihaning yuragi |

---

## 3. Collection'lar

| Collection | Fayl | Vazifasi | Burak'dagi juftligi |
|---|---|---|---|
| `members` | `Member_model.ts` | Foydalanuvchi (USER) va do'kon admini (SHOP) | Member (RESTAURANT → SHOP) |
| `pets` | `Pet_model.ts` | Hayvonning "tibbiy kartasi" | yo'q |
| `products` | `Product_model.ts` | Ozuqa, o'yinchoq, aksessuar | Product (size/volume → weightKg, target) |
| `orders` | `Order_model.ts` | Mahsulot buyurtmasi | Order (o'zgarmagan) |
| `orderItems` | `Orderitem_model.ts` | Buyurtma ichidagi mahsulot | OrderItem (o'zgarmagan) |
| `views` | `View_model.ts` | Kim nimani ko'rgani | View (+ SERVICE guruhi) |
| `services` | `Service_model.ts` | Grooming, cho'miltirish, tirnoq | yo'q |
| `groomers` | `Groomer_model.ts` | 미용사 va ish jadvali | yo'q |
| `bookings` | `Booking_model.ts` | Bitta bron | Order'ga o'xshash |
| `bookingSlots` | `BookingSlot_model.ts` | 30 daqiqalik band qilingan vaqtlar | yo'q |

---

## 4. Bog'lanishlar (cardinality)

| Bog'lanish | Turi | Ma'nosi |
|---|---|---|
| MEMBER → PET | 1 : ko'p | Bitta egada bir nechta hayvon bo'lishi mumkin |
| MEMBER → ORDER | 1 : ko'p | Burak'dagidek |
| ORDER → ORDER_ITEM | 1 : 1+ | Buyurtmada kamida bitta mahsulot bo'ladi |
| PRODUCT → ORDER_ITEM | 1 : ko'p | Bitta mahsulot ko'p buyurtmada |
| MEMBER → BOOKING | 1 : ko'p | Kim bron qildi |
| PET → BOOKING | 1 : ko'p | Qaysi hayvon uchun |
| SERVICE → BOOKING | 1 : ko'p | Qanday xizmat |
| GROOMER → BOOKING | 1 : ko'p | Kim bajaradi |
| BOOKING → BOOKING_SLOT | 1 : 1+ | 90 daqiqalik bron = 3 ta slot |
| GROOMER → BOOKING_SLOT | 1 : ko'p | Groomerning band vaqtlari |

**Muhim:** BOOKING — to'rtta collection'ni birlashtiruvchi markaz: **kim** (Member) + **kimga** (Pet) + **nima** (Service) + **kim qiladi** (Groomer).

---

## 5. Embed yoki reference?

MongoDB'da har bir bog'lanish uchun shu savolga javob berish kerak.

| Ma'lumot | Qaror | Sabab |
|---|---|---|
| Pet ichidagi emlashlar | **Embed** (`petVaccinations: []`) | Doim pet bilan birga o'qiladi, soni kam (5–10 ta), alohida so'ralmaydi |
| Service ichidagi o'lcham narxlari | **Embed** (`servicePricing.SMALL/MEDIUM/LARGE`) | Har doim 3 ta, xizmatning bir qismi |
| Booking → Pet, Service, Groomer | **Reference** (`ObjectId`) | Ular mustaqil yashaydi, ko'p bronlar bitta pet'ga ishora qiladi |
| Order → OrderItem | **Reference** (alohida collection) | Burak formati saqlandi |
| Booking ichidagi narx va o'lcham | **Snapshot** (nusxa) | Keyin narx o'zgarsa ham eski bron to'g'ri qoladi |

Qoida: *"Birga o'qiladi va soni cheklangan → embed. Mustaqil yashaydi yoki ko'p joydan murojaat qilinadi → reference."*

---

## 6. Indexlar

| Collection | Index | Nega kerak |
|---|---|---|
| `members` | `memberNick` unique, `memberPhone` unique | Burak'dagidek |
| `products` | `{productName, productWeightKg}` unique | 2kg va 6kg qadoq alohida mahsulot |
| `services` | `serviceName` unique | Bir xil nomli xizmat bo'lmasin |
| `pets` | `ownerId` | "Mening hayvonlarim" so'rovi tez ishlasin |
| `bookings` | `memberId` | "Mening bronlarim" |
| `bookings` | `{groomerId, startAt}` | Admin kunlik jadvali |
| `bookingSlots` | **`{groomerId, slotStart}` UNIQUE** | Ikki bron ustma-ust tushmasligining kafolati |
| `bookingSlots` | `bookingId` | Bron bekor bo'lganda slotlarni tez o'chirish |

### BookingSlot qanday ishlaydi

```
Mina (groomer) uchun 10:00–11:30 bron (90 daqiqa):
  bookingSlots: { Mina, 10:00 }, { Mina, 10:30 }, { Mina, 11:00 }

Boshqa user 11:00–12:00 ni bron qilmoqchi:
  { Mina, 11:00 } yozishga urinadi → E11000 duplicate key → "Bu vaqt band"
```

Ikki so'rov bir millisekundda kelsa ham, MongoDB bittasini rad etadi. "Tekshirdim → bo'sh ekan → yozdim" orasidagi poyga (race condition) bo'lmaydi.

---

## 7. Aggregation natijalari (frontend type'lari)

Burak'dagi `Order` type'iga `$lookup` natijasida `orderItems` va `productData` qo'shilgan edi.
Booking uchun ham xuddi shu pattern:

```ts
// frontend: src/lib/types/booking.ts
export interface Booking {
  _id: string;
  memberId: string;
  petId: string;
  serviceId: string;
  groomerId: string;
  bookingStatus: BookingStatus;
  startAt: Date;
  endAt: Date;
  petSizeAtBooking: PetSize;
  bookingPrice: number;
  bookingDurationMin: number;
  memberRequest?: string;
  groomerNote?: string;
  createdAt: Date;
  updatedAt: Date;

  /** From aggregation */
  petData: Pet[];
  serviceData: Service[];
  groomerData: Groomer[];
}
```

Bo'sh vaqtlar endpoint'i (`GET /booking/availability`) qaytaradigan shakl:

```ts
export interface AvailableSlot {
  groomerId: string;
  groomerName: string;
  startAt: string; // "2026-12-12T10:00:00+09:00"
  endAt: string;
}
```

---

## 8. Frontend Redux state xaritasi

`burak-react` dagi `src/lib/types/screen.ts` formatida. Har bir sahifa = bitta slice.

```ts
export interface AppRootState {
  homePage: HomePageState;
  productsPage: ProductsPageState;
  servicesPage: ServicesPageState; // yangi
  petsPage: PetsPageState; //         yangi
  bookingsPage: BookingsPageState; // yangi
  ordersPage: OrderPageState;
}

export interface HomePageState {
  popularProducts: Product[]; // Burak: popularDishes
  newProducts: Product[]; //     Burak: newDishes
  services: Service[];
  topUsers: Member[];
}

export interface ProductsPageState {
  shop: Member | null; //        Burak: restaurant
  chosenProduct: Product | null;
  products: Product[];
}

export interface ServicesPageState {
  services: Service[];
  groomers: Groomer[];
  chosenService: Service | null;
  availableSlots: AvailableSlot[];
}

export interface PetsPageState {
  myPets: Pet[];
  chosenPet: Pet | null;
}

export interface BookingsPageState {
  // OrdersPage'dagi PAUSE/PROCESS/FINISH tablari kabi
  bookedBookings: Booking[];
  doneBookings: Booking[];
  cancelledBookings: Booking[]; // CANCELLED + NO_SHOW
}
```

Sahifalar (`App.tsx` dagi `<Route>` lar):

| URL | Sahifa | Burak'dagi juftligi |
|---|---|---|
| `/` | HomePage | HomePage |
| `/products` | ProductsPage | ProductsPage |
| `/services` | ServicesPage (xizmat → pet → kun → vaqt tanlash) | yo'q |
| `/my-pets` | PetsPage | yo'q |
| `/bookings` | BookingsPage | OrdersPage formatida |
| `/orders` | OrdersPage | OrdersPage |
| `/member-page` | UserPage | UserPage |
| `/help` | HelpPage | HelpPage |

---

## 9. Ikki router: kim qaysi collection'ga yozadi

Burak'dagidek ikkita router: `router.ts` (SPA, JWT, JSON) va `router-admin.ts` (BSSR, session, EJS).

| Collection | USER (SPA, `router.ts`) | SHOP (admin, `router-admin.ts`) | Cron |
|---|---|---|---|
| members | o'zini yangilaydi | userlarni bloklaydi | — |
| pets | qo'shadi, tahrirlaydi, o'chiradi | faqat `petCareNotes` yozadi | emlash eslatmasi |
| products | o'qiydi | yaratadi, tahrirlaydi | — |
| orders / orderItems | yaratadi, bekor qiladi | statusni o'zgartiradi | — |
| services | o'qiydi | yaratadi, narx belgilaydi | — |
| groomers | o'qiydi | yaratadi, jadval belgilaydi | — |
| bookings | yaratadi, faqat BOOKED holatdagini bekor qiladi | CHECKED_IN, DONE, CANCELLED | NO_SHOW |
| bookingSlots | bron bilan birga avtomatik | bron bilan birga avtomatik | bekor bo'lganda o'chiriladi |
