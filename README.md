# Pawfect Backend

Pet shop & grooming booking backend for Korean pet salons.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%206-47A248?logo=mongodb&logoColor=white)

## 한국어 요약

Pawfect는 반려동물 용품 쇼핑몰과 미용 예약을 하나로 묶은 백엔드입니다. 고객은 상품을 주문하고, 반려동물 프로필과 예방접종 기록을 관리하며, 미용사와 시간을 골라 30분 단위로 예약할 수 있습니다. 중복 예약은 MongoDB 유니크 인덱스로, 재고 초과 판매는 원자적 재고 차감으로 막았고, 모든 시간 계산은 한국 시간(KST) 기준입니다. 노쇼 처리, 예약 알림, 예방접종 알림은 스케줄러 작업이 자동으로 처리합니다.

## Admin panel

| Login | Dashboard |
|---|---|
| ![Admin landing page with log in and shop sign up](docs/screenshots/login.png) | ![Admin dashboard with today's numbers](docs/screenshots/dashboard.png) |
| Landing page of the shop admin: log in or create the single shop account. | Today at a glance (KST): bookings, in progress, done, expected revenue, the next bookings, groomers on duty and low stock. |
| **Grooming schedule** | **Products** |
| ![Daily grooming schedule by groomer](docs/screenshots/grooming.png) | ![Product list with on-sale switches](docs/screenshots/products.png) |
| One column per groomer in 30-minute rows. Check in, finish with a care note or cancel without reloading the page. | Search, switch products on sale or pause them, soft delete, and add new products with up to five images. |

## Features

**Shop**
- Product catalog with paging, sorting, name search and filters by collection (`FOOD`, `SNACK`, `TOY`, `CARE`, `ACCESSORY`) and target (`DOG`, `CAT`, `ALL`)
- Orders where the server calculates prices and totals (free delivery from 50,000 won, otherwise a 3,000 won fee)
- Payment (`PAUSE` → `PROCESS`) decrements stock atomically and adds a member point exactly once
- Admin pages (EJS): a dashboard with today's numbers, the daily grooming schedule, products and users

**Pet profile**
- Pet card: species, breed, size, gender, neutered flag, birth date, weight, allergies, photo
- Embedded vaccination history with next due dates
- `petCareNotes` written only by the shop, carried over from the groomer's note when a booking is finished
- Soft delete (`DELETE` status); every pet endpoint is scoped to its owner

**Grooming booking**
- Services priced per pet size (price and duration per `SMALL` / `MEDIUM` / `LARGE`)
- Availability search per day, per groomer, from each groomer's working days and hours
- 30-minute slots, at least 60 minutes ahead, up to 30 days ahead
- Owner cancellation up to 120 minutes before start; the shop moves bookings through check-in, done and no-show

**Notifications & jobs**
- `bookingCleanup` every 10 minutes: auto no-show, broken booking cleanup, orphan slot cleanup
- `dailyReminders` at 09:00 KST: vaccination due within 7 days, tomorrow's bookings
- Idempotent notification writes (unique key + upsert), kept for 90 days (TTL index)
- `GET /notification/my`, `GET /notification/unread-count`, `POST /notification/read` (single or all) and `POST /notification/read-all`

## Architecture

```mermaid
flowchart LR
  SPA["React SPA"] -->|"JWT cookie: accessToken"| R["router.ts (REST, JSON)"]
  ADM["Admin pages (EJS)"] -->|"express-session"| RA["router-admin.ts (BSSR)"]
  R --> C["Controllers"]
  RA --> C
  C --> S["Services (src/models)"]
  CRON["Cron jobs (node-cron, Asia/Seoul)"] --> S
  S --> M["Mongoose schemas"]
  M --> DB[("MongoDB")]
```

- `router.ts` serves the SPA. Auth is a JWT in an `httpOnly` cookie; every authenticated request reloads the member and requires `ACTIVE` status.
- `router-admin.ts` serves the shop admin under `/admin` with sessions stored in MongoDB. Only one `SHOP` member can exist (partial unique index).
- Layers: Router → Controller (`src/controllers`) → Service (`src/models`) → Model (`src/schema`).
- Errors are returned as JSON `{ code, message }` with no stack traces; unknown routes return 404.

## Data model

Shortened view. The full model with fields, indexes and flows is in [docs/ER_MODEL.md](docs/ER_MODEL.md).

```mermaid
erDiagram
  MEMBER ||--o{ PET : owns
  MEMBER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "sold as"
  MEMBER ||--o{ BOOKING : makes
  PET ||--o{ BOOKING : "is groomed in"
  SERVICE ||--o{ BOOKING : "booked as"
  GROOMER ||--o{ BOOKING : performs
  BOOKING ||--|{ BOOKING_SLOT : reserves
  MEMBER ||--o{ NOTIFICATION : receives

  BOOKING {
    ObjectId memberId FK
    ObjectId petId FK
    ObjectId groomerId FK
    string bookingStatus
    date startAt
    date endAt
    number bookingPrice "snapshot"
  }
  BOOKING_SLOT {
    ObjectId groomerId "unique with slotStart"
    ObjectId petId "unique with slotStart"
    date slotStart
    ObjectId bookingId FK
  }
  NOTIFICATION {
    ObjectId memberId FK
    string notificationType
    ObjectId notificationRefId
    string dedupeKey
    date createdAt "TTL 90 days"
  }
```

## Engineering highlights

The concurrency results below come from parallel HTTP requests sent to a locally running server with a script (not part of this repository).

### Double-booking prevention
**Problem:** two customers request the same groomer at the same time, or one pet is booked with two groomers at once. A "check, then insert" flow lets both through.
**Solution:** each booking writes one `bookingSlots` document per 30-minute slot. Unique indexes on `{groomerId, slotStart}` and `{petId, slotStart}` make MongoDB the single referee; a duplicate key error returns 409 with a clear message.
**Tested:** 10 parallel requests for the same groomer and time gave 1 × 201 and 9 × 409. The same pet sent to two groomers at the same time, 10 rounds of 2 parallel requests, gave exactly one 201 and one 409 every round.

### Compensation instead of transactions
**Problem:** the booking and its slots are separate writes, so a failure in between can leave a booking without slots.
**Solution:** on a duplicate key error the request deletes only its own slots (`deleteMany({ bookingId })`) and its booking, so the winner's slots are never touched. The remaining gap, a server crash between the two writes, is closed by the `bookingCleanup` job: `BOOKED` bookings older than 5 minutes with fewer slots than `ceil(duration / 30)` are removed with their slots. Such a booking never holds time, so it cannot cause a double booking.
**Tested:** the cleanup job was run against prepared broken data and removed it; a second run changed nothing.

### Atomic stock decrement and double-click protection
**Problem:** two buyers pay for the last item at once, or one buyer double-clicks "pay".
**Solution:** each item is decremented with `findOneAndUpdate({ _id, productLeftCount: { $gte: qty } }, { $inc: { productLeftCount: -qty } })`, which is atomic on a single document. If any item fails, the request returns only what it decremented (`$inc: +qty`) and responds 409. The status change is a conditional update on the previous status, so only one payment of an order can succeed and the point is added once.
**Tested:** with stock 3, 10 parallel payments gave 3 × 200 and 7 × 409, and stock ended at 0. The same order (quantity 2) paid 5 times in parallel succeeded once; stock dropped by 2 and the member got 1 point.

### State machines
**Problem:** if the client sends the new status, it can jump straight to `DONE` or `FINISH`.
**Solution:** `BOOKING_TRANSITIONS` (`BOOKED` → `CHECKED_IN` / `CANCELLED` / `NO_SHOW`, `CHECKED_IN` → `DONE`) and `ORDER_TRANSITIONS` (`PAUSE` → `PROCESS` / `DELETE`, `PROCESS` → `FINISH`) list the only allowed moves; anything else is 400. Each move is a conditional update on the current status, so parallel requests cannot both apply.
**Tested:** covered by the double-click payment test above (1 success out of 5).

### Idempotent jobs
**Problem:** a job may run twice (retry, restart, catch-up) and must not send duplicate notifications.
**Solution:** notifications are written with `updateOne(key, { $setOnInsert }, { upsert: true })` under a unique index on `{memberId, notificationType, notificationRefId, dedupeKey}`; `dedupeKey` is the vaccine name plus due date, or the booking date. Auto no-show uses a conditional update, so a status the admin already changed is left alone. If the server starts after 09:00 KST, the daily job runs once immediately (catch-up).
**Tested:** first runs created the expected notifications; second runs created none. Catch-up was checked with a fixed clock: no run at 08:00 KST, one run at 10:00 KST.

### KST time handling
**Problem:** the server may run in UTC while the salon works in Korean time.
**Solution:** dates are always built with an explicit offset (`${date}T${HH:mm}:00+09:00`), the weekday comes from the KST date, and a client `startAt` must include an offset. Cron jobs run with `timezone: "Asia/Seoul"`, and the reminder windows are KST day boundaries. Korea has no daylight saving time, so a fixed offset is exact.
**Tested:** the catch-up check above ran with the clock set in KST.

## From Burak to Pawfect

Pawfect started from Burak, my restaurant ordering backend, and kept its architecture and naming rules.

| Burak problem | Pawfect solution |
|---|---|
| Order item prices came from the client | Server reads prices from the database; `itemPrice` and `orderTotal` are snapshots |
| Client could set any order status | `ORDER_TRANSITIONS` plus conditional updates |
| Paying again added another point | Point is added only on a successful `PAUSE` → `PROCESS` |
| Stock was not decremented on payment | Atomic `$gte` + `$inc` decrement with compensation |
| `req.body` written straight to the database | Whitelisted fields on signup, profile, pet and admin updates |
| CORS allowed any origin | `CLIENT_URLS` whitelist |
| Access token returned in the response body | Token only in an `httpOnly`, `SameSite=Lax` cookie |
| Session created for every visitor | `saveUninitialized: false` |

## API reference

Auth: **none** = public, **user** = JWT cookie (`ACTIVE` member), **optional** = works without login, **admin** = shop session.

### SPA (`router.ts`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/member/shop` | none | Shop (admin) public profile |
| POST | `/member/signup` | none | Sign up, sets the auth cookie |
| POST | `/member/login` | none | Log in, sets the auth cookie |
| POST | `/member/logout` | user | Clear the auth cookie |
| GET | `/member/detail` | user | My profile |
| POST | `/member/update` | user | Update my profile (multipart `memberImage`) |
| GET | `/member/top-users` | none | Most active users |
| GET | `/product/all` | none | Products on sale. All query params optional: `page` (default 1), `limit` (1–50, default 8), `order` (`createdAt` newest first, default; `productViews` most viewed first; `productPrice` cheapest first), `productCollection`, `productTarget` (`DOG` / `CAT` also include `ALL` products), `search` (product name, up to 50 chars). Invalid values return 400 |
| GET | `/product/:id` | optional | Product detail, counts views for logged-in users |
| POST | `/order/create` | user | Create an order from `[{ productId, itemQuantity }]` |
| GET | `/order/all` | user | My orders (`orderStatus`, `page`, `limit` 1–50; invalid values return 400) |
| POST | `/order/update` | user | Change my order status (pay, cancel, finish) |
| POST | `/pet/create` | user | Add a pet (multipart `petImage`) |
| GET | `/pet/my` | user | My pets |
| GET | `/pet/:id` | user | Pet detail |
| POST | `/pet/update` | user | Update a pet. `petGender: null` clears the gender; other values outside the enum return 400 |
| POST | `/pet/delete` | user | Soft delete a pet. 409 if it still has upcoming `BOOKED` / `CHECKED_IN` bookings (cancel them first); past bookings do not block |
| POST | `/pet/vaccination/add` | user | Add a vaccination record |
| GET | `/service/all` | none | Grooming services |
| GET | `/service/:id` | optional | Service detail |
| GET | `/groomer/all` | none | Groomers |
| GET | `/booking/availability` | user | Free start times (`serviceId`, `petId`, `date`, optional `groomerId`) |
| POST | `/booking/create` | user | Book a slot |
| GET | `/booking/my` | user | My bookings (`page`, `limit`; filter by `bookingStatus` **or** `scope`: `upcoming` = `BOOKED` / `CHECKED_IN`, nearest first; `past` = `DONE` / `NO_SHOW`, newest first; `cancelled`, newest first). Both filters together or an unknown value return 400 |
| POST | `/booking/cancel` | user | Cancel my booking |
| GET | `/notification/my` | user | My notifications (`isRead`, `page`, `limit`) |
| GET | `/notification/unread-count` | user | Number of my unread notifications: `{ count }` |
| POST | `/notification/read` | user | Mark one (`notificationId`) or all (`all: true`) as read |
| POST | `/notification/read-all` | user | Mark all my unread notifications as read; returns `{ modifiedCount }` |

### Admin (`router-admin.ts`, prefix `/admin`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/admin` | none | Dashboard for the logged-in shop (today in KST: bookings, in progress, done, expected revenue, next 3 bookings, low stock, groomers working today); landing page otherwise |
| GET / POST | `/admin/signup` | none | Create the shop account (only one allowed, image required) |
| GET / POST | `/admin/login` | none | Shop login |
| GET | `/admin/logout` | none | Log out |
| GET | `/admin/check-me` | none | Current session member |
| GET | `/admin/product/all` | admin | Product list page (everything except `DELETE`; search, on-sale switch, delete, new-product panel) |
| POST | `/admin/product/create` | admin | Create a product (multipart, 1–5 `productImages`). Returns JSON: 201 `{ data }` or `{ code, message }` |
| POST | `/admin/product/:id` | admin | Update a product (e.g. `productStatus`: `PROCESS` / `PAUSE`, or `DELETE` to remove it). Returns JSON `{ data }` |
| GET | `/admin/booking/schedule` | admin | Daily grooming schedule (`date`, default today in KST); statuses change without a page reload |
| POST | `/admin/booking/status` | admin | Change a booking status |
| GET | `/admin/user/all` | admin | User list page (newest first; search, `ACTIVE` / `BLOCK` switch) |
| POST | `/admin/user/edit` | admin | Set a user's status (`ACTIVE` / `BLOCK`) |

Uploads accept JPEG, PNG and WebP up to 5 MB and are served from `/uploads`.

## Getting started

**Requirements:** Node.js and a MongoDB database (for example MongoDB Atlas).

```bash
npm install
cp .env.example .env   # then fill in the values
```

Environment variables (see [.env.example](.env.example)):

| Key | Description |
|---|---|
| `MONGO_URL` | MongoDB connection string (database `Pawfect`) |
| `PORT` | HTTP port, default `3003` |
| `SECRET_TOKEN` | JWT signing secret |
| `SESSION_SECRET` | Admin session signing secret |
| `CLIENT_URLS` | Comma-separated allowed frontend origins, default `http://localhost:3000` |
| `NODE_ENV` | `production` enables `secure` cookies |
| `TRUST_PROXY` | Number of trusted reverse proxies (usually `1`); empty = disabled |
| `CRON_ENABLED` | `false` disables scheduled jobs (enabled when not set) |

```bash
npm run seed         # services, groomers and sample products (safe to run again)
npm run start:dev    # dev server with nodemon
```

- Create the shop admin at `http://localhost:3003/admin/signup` (port = `PORT` in `.env`; only one shop account can exist).
- `npm run jobs:run` runs both jobs once and prints the result; `npm run jobs:run -- cleanup` or `-- daily` runs one.
- `npm run reset:test` lists test data that would be removed (dry run); `npm run reset:test -- --yes` removes it. Test users are recognised by nickname: `petA`, `petB`, `svc`, `bkA`, `bkB` or `pftest` (frontend tests) followed by digits. Add `--skip-prefix pftest` (repeatable or comma-separated) to keep users with that prefix, e.g. while frontend tests are running; an unknown prefix stops the script before anything is deleted. Real users, the real admin, products, services and groomers are not touched.

### Demo data

```bash
npm run seed:demo            # dry run: shows what would be created
npm run seed:demo -- --yes   # writes the demo data (run `npm run seed` first)
npm run seed:demo -- --reset --yes   # deletes all data of the demo members and recreates the demo from scratch
```

Fills the shop with realistic portfolio data: 20 products from fictional brands (Mungmung Farm, Nyang Club, Hanu Pet Kitchen, Seoul Tail, Pawfect Lab) across all 5 categories, 15 members with 22 pets (vaccinations, some due soon), past orders and finished grooming visits with groomer notes, product views and a few upcoming bookings. History goes through the real services, so stock, points and pet care notes follow the same rules as the app (points are never written by hand). The script is idempotent and does not touch existing users or the admin; `reset:test` never removes demo members. With `--reset` (dry run without `--yes`) it first removes the demo members' pets, orders, bookings, views and notifications; demo products are kept, and the deleted orders and views are given back to their stock and view counters.

**Demo account:** `demo` / `demo1234` (every demo member uses the same password). Photos are from Unsplash; see [docs/CREDITS.md](docs/CREDITS.md).

Production build:

```bash
npm run build        # compiles TypeScript to dist/ and copies EJS views and public assets
npm run start:prod   # runs dist/server.js
```

Run `start:prod` from the project root: `.env` and `uploads/` are read from the current directory.

## Project structure

```
src/
├── server.ts            # MongoDB connection, HTTP server, startJobs()
├── app.ts               # middleware, CORS, session, routers, error handlers
├── router.ts            # SPA REST API (JWT)
├── router-admin.ts      # shop admin BSSR (session, EJS)
├── seed.ts              # initial services, groomers, products
├── controllers/         # request handling, input whitelists
├── models/              # services (business logic)
├── schema/              # Mongoose schemas and indexes
├── jobs/                # cron jobs: bookingCleanup, dailyReminders, runner
├── scripts/             # seedDemo + demoData, resetTestData, runJobs, copyAssets (build)
├── libs/
│   ├── enums/           # statuses, transitions, constants
│   ├── types/           # TypeScript types
│   ├── utils/           # KST time, uploads, error handlers
│   ├── config.ts
│   └── Errors.ts
├── views/               # EJS admin pages
└── public/              # admin CSS, JS, images
assets/demo/             # demo product, pet and avatar photos (WebP) used by seed:demo
docs/ER_MODEL.md         # data model, indexes, booking/order/job flows
docs/CREDITS.md          # photographers and Unsplash links for the demo photos
docs/screenshots/        # admin panel screenshots
```

## Production notes

- **Reverse proxy:** behind a TLS-terminating proxy (nginx, load balancer) with `NODE_ENV=production`, set `TRUST_PROXY=1` (number of proxies in front of the app). Otherwise express-session does not see the request as HTTPS and will not send the `secure` admin cookie. An invalid value stops the server at startup.
- **One site for frontend and API:** cookies use `SameSite=Lax`, so the SPA and the API should be served from the same site (for example `example.com` and `api.example.com`). A different site would need `SameSite=None`.
- **Scheduled jobs:** the job lock works inside one process only. With several instances, set `CRON_ENABLED=true` on exactly one of them and `false` on the others.

## Roadmap

- `pawfect-react` frontend (React SPA)
- Toss Payments integration
- Multilingual support

## Author

Makhmudkhuja · GitHub: [Maxmudxoja](https://github.com/Maxmudxoja)
