// DEMO MA'LUMOTLARI: `npm run seed:demo` (src/scripts/seedDemo.ts) shu fayldagi ro'yxatlardan foydalanadi.
// Bu fayl faqat ma'lumot (model import qilmaydi) — shuning uchun resetTestData.ts ham DEMO_MEMBER_NICKS ni xavfsiz import qiladi.
// Brendlar o'ylab topilgan (real brend emas). Rasmlar: assets/demo/** (Unsplash License, mualliflar docs/CREDITS.md da).
import { ProductCollection, ProductTarget } from "../libs/enums/product_enum";
import { PetGender, PetSize, PetSpecies } from "../libs/enums/pet_enum";

// Barcha demo a'zolarning paroli (portfolio uchun ochiq).
export const DEMO_PASSWORD = "demo1234";

// Demo mahsulot. key — skript ichidagi qisqa nom (bazaga yozilmaydi), images — assets/demo/products/ dagi fayl nomlari.
// productLeftCount — tarix (buyurtmalar) yaratilgandan KEYIN qolishi kerak bo'lgan stock: skript boshlang'ich stockni
// "shu son + tarixda sotiladigan miqdor" qilib yaratadi, to'lov paytida stock haqiqiy service orqali kamayadi.
export interface DemoProduct {
  key: string;
  productCollection: ProductCollection;
  productTarget: ProductTarget;
  productBrand: string;
  productName: string;
  productPrice: number;
  productLeftCount: number;
  productWeightKg?: number;
  productDesc: string;
  images: string[];
  // Popular bo'limi uchun: har bir demo a'zo bu mahsulotni ochish ehtimoli (0..1).
  popularity: number;
}

export const DEMO_PRODUCTS: DemoProduct[] = [
  // FOOD
  {
    key: "lambKibble",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.DOG,
    productBrand: "Mungmung Farm",
    productName: "Lamb & Brown Rice Adult Dog Food",
    productPrice: 32900,
    productLeftCount: 42,
    productWeightKg: 2,
    productDesc:
      "Single-protein lamb recipe with brown rice and pumpkin for adult dogs 1–7 years. Small 9mm kibble, no corn, wheat or soy. Resealable 2kg bag.",
    images: ["food-dog1.webp", "food-dog2.webp"],
    popularity: 0.85,
  },
  {
    key: "salmonCat",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.CAT,
    productBrand: "Nyang Club",
    productName: "Salmon & Rice Indoor Cat Food",
    productPrice: 28500,
    productLeftCount: 35,
    productWeightKg: 1.5,
    productDesc:
      "Indoor formula for adult cats with salmon as the first ingredient, added fibre for hairball control and taurine for heart health. 1.5kg.",
    images: ["food-cat1.webp", "food-cat2.webp"],
    popularity: 0.7,
  },
  {
    key: "duckPuppy",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.DOG,
    productBrand: "Hanu Pet Kitchen",
    productName: "Grain-Free Duck Puppy Food",
    productPrice: 24900,
    productLeftCount: 3,
    productWeightKg: 1.2,
    productDesc:
      "Grain-free duck and sweet potato recipe for puppies 2–12 months, with DHA for brain development. Extra-small kibble for tiny mouths. 1.2kg.",
    images: ["food-pup2.webp"],
    popularity: 0.5,
  },
  {
    key: "seniorPate",
    productCollection: ProductCollection.FOOD,
    productTarget: ProductTarget.CAT,
    productBrand: "Seoul Tail",
    productName: "Senior Cat Chicken Pâté 12 × 85g",
    productPrice: 21000,
    productLeftCount: 27,
    productWeightKg: 1.02,
    productDesc:
      "Soft chicken pâté for cats 7+ with lower phosphorus and added moisture to support kidneys. 12 single-serve 85g cans.",
    images: ["food-wet2.webp"],
    popularity: 0.4,
  },
  // SNACK
  {
    key: "liverBites",
    productCollection: ProductCollection.SNACK,
    productTarget: ProductTarget.ALL,
    productBrand: "Hanu Pet Kitchen",
    productName: "Freeze-Dried Beef Liver Bites",
    productPrice: 12900,
    productLeftCount: 60,
    productWeightKg: 0.1,
    productDesc:
      "100% Korean beef liver, freeze-dried in small cubes. Single ingredient, high-value training reward for dogs and cats. 100g.",
    images: ["snack-1.webp"],
    popularity: 0.8,
  },
  {
    key: "boneBiscuits",
    productCollection: ProductCollection.SNACK,
    productTarget: ProductTarget.DOG,
    productBrand: "Mungmung Farm",
    productName: "Oven-Baked Bone Biscuits",
    productPrice: 9800,
    productLeftCount: 48,
    productWeightKg: 0.3,
    productDesc:
      "Crunchy bone-shaped biscuits with oat flour, sweet potato and peanut butter. Baked in small batches, no artificial colours. 300g.",
    images: ["snack-bone.webp"],
    popularity: 0.55,
  },
  {
    key: "tunaLick",
    productCollection: ProductCollection.SNACK,
    productTarget: ProductTarget.CAT,
    productBrand: "Nyang Club",
    productName: "Tuna Creamy Lick Treats 20 × 15g",
    productPrice: 6900,
    productLeftCount: 2,
    productWeightKg: 0.3,
    productDesc:
      "Squeezable tuna purée with added water for hydration. Serve from the tube or over dry food. 20 sticks of 15g.",
    images: ["snack-cat.webp"],
    popularity: 0.65,
  },
  // TOY
  {
    key: "ropeTug",
    productCollection: ProductCollection.TOY,
    productTarget: ProductTarget.DOG,
    productBrand: "Pawfect Lab",
    productName: "Cotton Rope Tug Toy",
    productPrice: 8900,
    productLeftCount: 30,
    productDesc:
      "Braided 100% cotton rope, 35cm, with two knots for a firm grip. Helps clean teeth while playing. Machine washable.",
    images: ["toy-rope1.webp", "toy-rope2.webp"],
    popularity: 0.45,
  },
  {
    key: "featherWand",
    productCollection: ProductCollection.TOY,
    productTarget: ProductTarget.CAT,
    productBrand: "Nyang Club",
    productName: "Feather Teaser Wand",
    productPrice: 7500,
    productLeftCount: 0,
    productDesc:
      "Flexible 90cm wand with a colourful feather-and-fleece tail and a tiny bell. Includes one refill. Always supervise play.",
    images: ["toy-cat1.webp", "toy-cat5.webp"],
    popularity: 0.75,
  },
  {
    key: "plushDuck",
    productCollection: ProductCollection.TOY,
    productTarget: ProductTarget.DOG,
    productBrand: "Seoul Tail",
    productName: "Squeaky Plush Duck",
    productPrice: 11000,
    productLeftCount: 22,
    productDesc:
      "Soft plush duck, 28cm, with a double-stitched seam and a squeaker in the body. Best for gentle chewers and small to medium dogs.",
    images: ["toy-x2.webp", "toy-x1.webp"],
    popularity: 0.5,
  },
  {
    key: "foamBalls",
    productCollection: ProductCollection.TOY,
    productTarget: ProductTarget.CAT,
    productBrand: "Pawfect Lab",
    productName: "Rainbow Foam Balls 6-Pack",
    productPrice: 3900,
    productLeftCount: 55,
    productDesc:
      "Six lightweight 4cm EVA foam balls in rainbow stripes. Quiet on floors, easy to bat around. For cats and kittens 3 months+.",
    images: ["toy-cat2.webp"],
    popularity: 0.3,
  },
  // CARE
  {
    key: "oatShampoo",
    productCollection: ProductCollection.CARE,
    productTarget: ProductTarget.ALL,
    productBrand: "Pawfect Lab",
    productName: "Oatmeal & Aloe Gentle Shampoo",
    productPrice: 16500,
    productLeftCount: 24,
    productWeightKg: 0.5,
    productDesc:
      "pH-balanced shampoo with colloidal oatmeal and aloe vera for dry or itchy skin. Tear-free, light green-tea scent. The same one we use in the salon. 500ml.",
    images: ["care-bath1.webp", "care-bath2.webp"],
    popularity: 0.6,
  },
  {
    key: "steelComb",
    productCollection: ProductCollection.CARE,
    productTarget: ProductTarget.ALL,
    productBrand: "Mungmung Farm",
    productName: "Stainless Steel Grooming Comb",
    productPrice: 13900,
    productLeftCount: 18,
    productDesc:
      "19cm comb with rounded stainless pins — wide and fine spacing on one comb. Removes tangles and loose undercoat on long-haired dogs and cats.",
    images: ["care-brush.webp"],
    popularity: 0.35,
  },
  {
    key: "toothKit",
    productCollection: ProductCollection.CARE,
    productTarget: ProductTarget.DOG,
    productBrand: "Seoul Tail",
    productName: "Enzymatic Toothpaste & Finger Brush Kit",
    productPrice: 14500,
    productLeftCount: 1,
    productWeightKg: 0.07,
    productDesc:
      "Chicken-flavoured enzymatic toothpaste (70g) with a soft silicone finger brush. No rinsing needed. For dogs 6 months+.",
    images: ["care-teeth.webp"],
    popularity: 0.4,
  },
  {
    key: "salmonOil",
    productCollection: ProductCollection.CARE,
    productTarget: ProductTarget.ALL,
    productBrand: "Hanu Pet Kitchen",
    productName: "Wild Salmon Oil Omega-3",
    productPrice: 22000,
    productLeftCount: 20,
    productWeightKg: 0.25,
    productDesc:
      "Cold-pressed wild salmon oil rich in EPA and DHA for a glossy coat and healthy joints. Easy pump bottle, 250ml.",
    images: ["care-oil2.webp"],
    popularity: 0.45,
  },
  // ACCESSORY
  {
    key: "stonewareBowl",
    productCollection: ProductCollection.ACCESSORY,
    productTarget: ProductTarget.ALL,
    productBrand: "Seoul Tail",
    productName: "Stoneware Food Bowl",
    productPrice: 26000,
    productLeftCount: 15,
    productDesc:
      "Hand-glazed stoneware bowl, 15cm wide and 5cm deep (about 450ml). Heavy enough not to slide, dishwasher safe.",
    images: ["bowl1.webp"],
    popularity: 0.3,
  },
  {
    key: "slowFeeder",
    productCollection: ProductCollection.ACCESSORY,
    productTarget: ProductTarget.DOG,
    productBrand: "Pawfect Lab",
    productName: "Slow Feeder Maze Bowl",
    productPrice: 15500,
    productLeftCount: 26,
    productDesc:
      "Maze-pattern slow feeder that makes meals last up to 5× longer and reduces bloating. Non-slip base, BPA-free, 22cm.",
    images: ["food-dog3.webp"],
    popularity: 0.55,
  },
  {
    key: "donutBed",
    productCollection: ProductCollection.ACCESSORY,
    productTarget: ProductTarget.ALL,
    productBrand: "Pawfect Lab",
    productName: "Donut Calming Bed — Medium",
    productPrice: 89000,
    productLeftCount: 8,
    productDesc:
      "Round 70cm bed with raised plush rim and a removable, washable cover. Fits dogs up to 12kg or two cats.",
    images: ["bed2.webp", "bed1.webp"],
    popularity: 0.9,
  },
  {
    key: "reflectiveLeash",
    productCollection: ProductCollection.ACCESSORY,
    productTarget: ProductTarget.DOG,
    productBrand: "Mungmung Farm",
    productName: "Reflective Padded Leash 1.5m",
    productPrice: 15900,
    productLeftCount: 33,
    productDesc:
      "1.5m nylon leash with reflective stitching for night walks, padded handle and a 360° swivel clip. For dogs up to 25kg.",
    images: ["leash1.webp", "leash3.webp"],
    popularity: 0.5,
  },
  {
    key: "sisalPost",
    productCollection: ProductCollection.ACCESSORY,
    productTarget: ProductTarget.CAT,
    productBrand: "Nyang Club",
    productName: "Sisal Scratching Post Tower",
    productPrice: 34000,
    productLeftCount: 9,
    productDesc:
      "78cm tower with two natural sisal posts, a padded lounge platform and a hanging pom-pom. Weighted base keeps it steady.",
    images: ["scratch1.webp", "scratch2.webp"],
    popularity: 0.7,
  },
];

// Emlash yozuvi: dueInDays — keyingi emlashgacha necha kun qolgan (manfiy = muddati o'tgan).
// vaccinatedAt = nextDueAt - 365 kun (yillik emlash) qilib hisoblanadi.
export interface DemoVaccination {
  vaccineName: string;
  dueInDays: number;
}

// Demo pet. image — assets/demo/pets/ dagi fayl. bookings — o'tgan DONE bronlar soni (ballni beradi).
export interface DemoPet {
  petName: string;
  petSpecies: PetSpecies;
  petBreed: string;
  petSize: PetSize;
  petGender: PetGender;
  petNeutered: boolean;
  petBirthDate: string;
  petWeightKg: number;
  petAllergies?: string[];
  image: string;
  vaccinations: DemoVaccination[];
  doneBookings: number;
}

// Demo a'zo. avatar — assets/demo/avatars/ dagi fayl (birinchi pet'ning kvadrat fotosi, odam yuzi emas).
// paidOrders — o'tgan, to'langan (FINISH) buyurtmalar soni: har biri backend qoidasi bo'yicha +1 ball beradi.
export interface DemoMember {
  memberNick: string;
  memberPhone: string;
  memberAddress: string;
  memberDesc: string;
  avatar: string;
  paidOrders: number;
  pets: DemoPet[];
}

const DOG_CORE = "DHPPL (종합백신)";
const DOG_RABIES = "Rabies (광견병)";
const DOG_KENNEL = "Kennel cough (켄넬코프)";
const CAT_CORE = "FVRCP (종합백신)";
const CAT_RABIES = "Rabies (광견병)";

export const DEMO_MEMBERS: DemoMember[] = [
  {
    memberNick: "demo",
    memberPhone: "010-0000-1001",
    memberAddress: "Mapo-gu, Seoul",
    memberDesc: "Demo account — Latte's and Gureum's human. Feel free to look around!",
    avatar: "poodle2.webp",
    paidOrders: 4,
    pets: [
      {
        petName: "Latte",
        petSpecies: PetSpecies.DOG,
        petBreed: "Toy Poodle",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2021-04-18",
        petWeightKg: 3.4,
        image: "poodle2.webp",
        vaccinations: [
          { vaccineName: DOG_CORE, dueInDays: 5 },
          { vaccineName: DOG_RABIES, dueInDays: 140 },
        ],
        doneBookings: 3,
      },
      {
        petName: "Gureum",
        petSpecies: PetSpecies.CAT,
        petBreed: "Persian",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2019-09-02",
        petWeightKg: 4.1,
        petAllergies: ["chicken"],
        image: "persian2.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 210 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "mochi_mom",
    memberPhone: "010-0000-1002",
    memberAddress: "Seongdong-gu, Seoul",
    memberDesc: "Maltese mom. Mochi gets a spa day every month.",
    avatar: "maltese1.webp",
    paidOrders: 7,
    pets: [
      {
        petName: "Mochi",
        petSpecies: PetSpecies.DOG,
        petBreed: "Maltese",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2020-06-11",
        petWeightKg: 2.9,
        image: "maltese1.webp",
        vaccinations: [
          { vaccineName: DOG_CORE, dueInDays: 3 },
          { vaccineName: DOG_RABIES, dueInDays: 95 },
        ],
        doneBookings: 6,
      },
    ],
  },
  {
    memberNick: "dubu_appa",
    memberPhone: "010-0000-1003",
    memberAddress: "Gangdong-gu, Seoul",
    memberDesc: "Dubu's dad. Fluffy cloud on four legs.",
    avatar: "bichon1.webp",
    paidOrders: 2,
    pets: [
      {
        petName: "Dubu",
        petSpecies: PetSpecies.DOG,
        petBreed: "Bichon Frisé",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2022-01-23",
        petWeightKg: 5.6,
        image: "bichon1.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 180 }],
        doneBookings: 2,
      },
    ],
  },
  {
    memberNick: "kongi_house",
    memberPhone: "010-0000-1004",
    memberAddress: "Bundang-gu, Seongnam",
    memberDesc: "Two corgis, zero clean floors.",
    avatar: "corgi1.webp",
    paidOrders: 5,
    pets: [
      {
        petName: "Kongi",
        petSpecies: PetSpecies.DOG,
        petBreed: "Pembroke Welsh Corgi",
        petSize: PetSize.MEDIUM,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2019-11-30",
        petWeightKg: 12.3,
        image: "corgi1.webp",
        vaccinations: [
          { vaccineName: DOG_CORE, dueInDays: 60 },
          { vaccineName: DOG_KENNEL, dueInDays: 9 },
        ],
        doneBookings: 3,
      },
      {
        petName: "Ppang",
        petSpecies: PetSpecies.DOG,
        petBreed: "Pembroke Welsh Corgi",
        petSize: PetSize.MEDIUM,
        petGender: PetGender.FEMALE,
        petNeutered: false,
        petBirthDate: "2023-05-14",
        petWeightKg: 10.8,
        image: "corgi3.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 120 }],
        doneBookings: 1,
      },
    ],
  },
  {
    memberNick: "nabi_and_me",
    memberPhone: "010-0000-1005",
    memberAddress: "Yeonsu-gu, Incheon",
    memberDesc: "Living with a very orange, very loud cat.",
    avatar: "tabby1.webp",
    paidOrders: 3,
    pets: [
      {
        petName: "Nabi",
        petSpecies: PetSpecies.CAT,
        petBreed: "Korean Shorthair",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2020-03-08",
        petWeightKg: 5.2,
        image: "tabby1.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 7 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "bori_walks",
    memberPhone: "010-0000-1006",
    memberAddress: "Seocho-gu, Seoul",
    memberDesc: "Golden retriever, two walks a day, rain or shine.",
    avatar: "golden1.webp",
    paidOrders: 6,
    pets: [
      {
        petName: "Bori",
        petSpecies: PetSpecies.DOG,
        petBreed: "Golden Retriever",
        petSize: PetSize.LARGE,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2018-08-19",
        petWeightKg: 31.5,
        petAllergies: ["beef"],
        image: "golden1.webp",
        vaccinations: [
          { vaccineName: DOG_CORE, dueInDays: 200 },
          { vaccineName: DOG_RABIES, dueInDays: -4 },
        ],
        doneBookings: 5,
      },
    ],
  },
  {
    memberNick: "tteok_cat",
    memberPhone: "010-0000-1007",
    memberAddress: "Jongno-gu, Seoul",
    memberDesc: "Tteok & Injeolmi — two folded ears each.",
    avatar: "fold1.webp",
    paidOrders: 6,
    pets: [
      {
        petName: "Tteok",
        petSpecies: PetSpecies.CAT,
        petBreed: "Scottish Fold",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2021-02-14",
        petWeightKg: 4.8,
        image: "fold1.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 75 }],
        doneBookings: 1,
      },
      {
        petName: "Injeolmi",
        petSpecies: PetSpecies.CAT,
        petBreed: "Scottish Fold",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2022-10-01",
        petWeightKg: 3.9,
        image: "fold2.webp",
        vaccinations: [
          { vaccineName: CAT_CORE, dueInDays: 4 },
          { vaccineName: CAT_RABIES, dueInDays: 150 },
        ],
        doneBookings: 1,
      },
    ],
  },
  {
    memberNick: "hodu_daddy",
    memberPhone: "010-0000-1008",
    memberAddress: "Suwon, Gyeonggi-do",
    memberDesc: "Hodu = walnut. Small dog, big opinions.",
    avatar: "poodle1.webp",
    paidOrders: 1,
    pets: [
      {
        petName: "Hodu",
        petSpecies: PetSpecies.DOG,
        petBreed: "Toy Poodle",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: false,
        petBirthDate: "2023-02-27",
        petWeightKg: 3.1,
        image: "poodle1.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 230 }],
        doneBookings: 2,
      },
    ],
  },
  {
    memberNick: "coco_seoul",
    memberPhone: "010-0000-1009",
    memberAddress: "Yongsan-gu, Seoul",
    memberDesc: "Coco and Choco, the Pomeranian sisters.",
    avatar: "pom1.webp",
    paidOrders: 2,
    pets: [
      {
        petName: "Coco",
        petSpecies: PetSpecies.DOG,
        petBreed: "Pomeranian",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2020-12-05",
        petWeightKg: 2.6,
        image: "pom1.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 110 }],
        doneBookings: 1,
      },
      {
        petName: "Choco",
        petSpecies: PetSpecies.DOG,
        petBreed: "Pomeranian",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2021-07-19",
        petWeightKg: 3.0,
        image: "pom2.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 6 }],
        doneBookings: 1,
      },
    ],
  },
  {
    memberNick: "mandu_family",
    memberPhone: "010-0000-1010",
    memberAddress: "Haeundae-gu, Busan",
    memberDesc: "Mandu the Shih Tzu and Kimchi the sausage dog.",
    avatar: "shihtzu1.webp",
    paidOrders: 1,
    pets: [
      {
        petName: "Mandu",
        petSpecies: PetSpecies.DOG,
        petBreed: "Shih Tzu",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2017-05-03",
        petWeightKg: 6.4,
        image: "shihtzu1.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 45 }],
        doneBookings: 1,
      },
      {
        petName: "Kimchi",
        petSpecies: PetSpecies.DOG,
        petBreed: "Miniature Dachshund",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2022-03-21",
        petWeightKg: 4.7,
        image: "dachs1.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 260 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "gaeul_and_ruby",
    memberPhone: "010-0000-1011",
    memberAddress: "Ilsan, Goyang",
    memberDesc: "A golden named Autumn and a ragdoll named Ruby.",
    avatar: "golden2.webp",
    paidOrders: 2,
    pets: [
      {
        petName: "Gaeul",
        petSpecies: PetSpecies.DOG,
        petBreed: "Golden Retriever",
        petSize: PetSize.LARGE,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2020-10-10",
        petWeightKg: 27.9,
        image: "golden2.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 30 }],
        doneBookings: 1,
      },
      {
        petName: "Ruby",
        petSpecies: PetSpecies.CAT,
        petBreed: "Ragdoll",
        petSize: PetSize.MEDIUM,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2021-06-06",
        petWeightKg: 6.8,
        image: "ragdoll1.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 190 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "yuzu_meow",
    memberPhone: "010-0000-1012",
    memberAddress: "Dalseo-gu, Daegu",
    memberDesc: "Yuzu steals socks. Professionally.",
    avatar: "tabby2.webp",
    paidOrders: 1,
    pets: [
      {
        petName: "Yuzu",
        petSpecies: PetSpecies.CAT,
        petBreed: "Korean Shorthair",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: true,
        petBirthDate: "2023-08-12",
        petWeightKg: 3.6,
        image: "tabby2.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 250 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "bam_the_shiba",
    memberPhone: "010-0000-1013",
    memberAddress: "Gwanak-gu, Seoul",
    memberDesc: "Bam (chestnut). Shiba scream specialist.",
    avatar: "shiba1.webp",
    paidOrders: 0,
    pets: [
      {
        petName: "Bam",
        petSpecies: PetSpecies.DOG,
        petBreed: "Shiba Inu",
        petSize: PetSize.MEDIUM,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2021-11-11",
        petWeightKg: 9.6,
        image: "shiba1.webp",
        vaccinations: [
          { vaccineName: DOG_CORE, dueInDays: 85 },
          { vaccineName: DOG_RABIES, dueInDays: 85 },
        ],
        doneBookings: 1,
      },
    ],
  },
  {
    memberNick: "haru_n_dal",
    memberPhone: "010-0000-1014",
    memberAddress: "Yuseong-gu, Daejeon",
    memberDesc: "Haru (day) the Maltese and Dal (moon) the kitten.",
    avatar: "maltese2.webp",
    paidOrders: 1,
    pets: [
      {
        petName: "Haru",
        petSpecies: PetSpecies.DOG,
        petBreed: "Maltese",
        petSize: PetSize.SMALL,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2019-01-15",
        petWeightKg: 3.8,
        image: "maltese2.webp",
        vaccinations: [{ vaccineName: DOG_CORE, dueInDays: 160 }],
        doneBookings: 1,
      },
      {
        petName: "Dal",
        petSpecies: PetSpecies.CAT,
        petBreed: "Siamese mix",
        petSize: PetSize.SMALL,
        petGender: PetGender.FEMALE,
        petNeutered: false,
        petBirthDate: "2024-04-02",
        petWeightKg: 2.4,
        image: "tux1.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 12 }],
        doneBookings: 0,
      },
    ],
  },
  {
    memberNick: "sori_cat_club",
    memberPhone: "010-0000-1015",
    memberAddress: "Nam-gu, Ulsan",
    memberDesc: "British Shorthair appreciation society, est. 2020.",
    avatar: "brit1.webp",
    paidOrders: 0,
    pets: [
      {
        petName: "Sori",
        petSpecies: PetSpecies.CAT,
        petBreed: "British Shorthair",
        petSize: PetSize.MEDIUM,
        petGender: PetGender.MALE,
        petNeutered: true,
        petBirthDate: "2020-02-20",
        petWeightKg: 6.1,
        image: "brit1.webp",
        vaccinations: [{ vaccineName: CAT_CORE, dueInDays: 300 }],
        doneBookings: 0,
      },
    ],
  },
];

// Demo a'zolar nick'lari. resetTestData.ts bularni hech qachon o'chirmaydi (sinov regex'iga mos kelsa ham).
export const DEMO_MEMBER_NICKS: string[] = DEMO_MEMBERS.map((m) => m.memberNick);

// Groomer izohlari (shop yozadi). Oxirgi DONE bronning izohi pet.petCareNotes ga tushadi.
export const DOG_GROOMER_NOTES: string[] = [
  "Calm during the bath. Light tangles behind the ears — brushing 2–3 times a week will help.",
  "Teddy cut, 6mm on the body. Enjoyed the dryer this time!",
  "Nails trimmed short; a little sensitive on the back paws, treats helped a lot.",
  "Ears were waxy — cleaned both. Recommend a quick ear check every week.",
  "Mats on the hind legs removed. A shorter trim before summer would be comfortable.",
  "Tear stains cleaned and face trimmed round. Very good today.",
  "Shedding season — full de-shed done. Expect much less fur at home for ~2 weeks.",
  "A bit anxious at first, settled after ten minutes. Same groomer next time is best.",
  "Slight redness on the belly, used oatmeal shampoo. Please keep an eye on it.",
  "Paw pads trimmed and nails ground smooth. No issues at all.",
];

export const CAT_GROOMER_NOTES: string[] = [
  "Sanitary trim and nails. Hissed once at the dryer, otherwise relaxed.",
  "Light mats on the belly removed. Daily brushing during shedding season recommended.",
  "Nails and ears done in 15 minutes — very cooperative.",
];

// Kelajakdagi bronlarga egasining izohlari (memberRequest).
export const MEMBER_REQUESTS: string[] = [
  "Please keep the ears long.",
  "First time with a new groomer — a bit shy.",
  "Short summer cut, please.",
  "",
  "She doesn't like the dryer on her face.",
  "",
];
