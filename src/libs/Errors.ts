// XATOLIKLAR TIZIMI. Service'lar `throw new Errors(code, message)` qiladi,
// controller'lar catch ichida `err instanceof Errors` bo'lsa shu code va message bilan javob qaytaradi.

// Javobda ishlatiladigan HTTP status kodlari.
export enum HttpCode {
  OK = 200,
  CREATED = 201,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  INTERNAL_SERVER_ERROR = 500,
  NOT_MODIFIED = 304,
  CONFLICT = 409,
  PAYLOAD_TOO_LARGE = 413,
}

// Clientga qaytariladigan tayyor xato xabarlari.
export enum Message {
  SOMETHING_WENT_WRONG = "Something went wrong !",
  NO_DATA_FOUND = "No data found !",
  CREATED_FAILED = "Created failed !",
  UPDATE_FAILED = "Update failed !",
  BAD_REQUEST = "Bad Request !",
  UNAUTHORIZED = "Unauthorized !",
  FORBIDDEN = "Forbidden !",
  NOT_FOUND = "Not Found !",
  INTERNAL_SERVER_ERROR = "Internal Server Error !",
  INVALID_JSON = "Request body is not valid JSON !",
  PAYLOAD_TOO_LARGE = "Request body is too large !",
  ROUTE_NOT_FOUND = "Requested API path not found !",
  PAGE_NOT_FOUND = "Page not found !",

  // Member (auth) ga oid xabarlar.
  NO_MEMBER_NICK = "No member with this nickname !",
  BLOCKED_USER = "You have been blocked, please contact the shop !",
  USED_NICK_PHONE = "This nickname or phone number is already used !",
  WRONG_PASSWORD = "Wrong password inserted , please try again !",
  NOT_AUTHENTICATED = "You are not logged in !",
  TOKEN_CREATION_FAILED = "Token creation error!",
  MEMBER_NOT_FOUND = "Member not found !",
  SHOP_MEMBER_PROTECTED = "Shop account cannot be changed here !",
  SHOP_ALREADY_EXISTS = "Shop admin already exists, please login !",
  IMAGE_REQUIRED = "Please upload an image !",

  // Fayl yuklash (uploader) ga oid xabarlar.
  ONLY_IMAGES_ALLOWED = "Only jpeg, jpg, png, webp images are allowed !",
  FILE_TOO_LARGE = "File size must be 5 MB or less !",

  // Service / Groomer ga oid xabarlar.
  SERVICE_NOT_FOUND = "Service not found !",

  // Booking (bron) ga oid xabarlar.
  GROOMER_NOT_FOUND = "Groomer not found !",
  BOOKING_DATE_OUT_OF_RANGE = "Booking date is out of the allowed range !",
  SLOT_ALREADY_TAKEN = "This time slot is already taken",
  PET_ALREADY_BOOKED = "This pet already has a booking at this time !",
  INVALID_BOOKING_TIME = "Booking time must be on a 30-minute boundary !",
  BOOKING_TOO_SOON = "Booking time is too soon !",
  GROOMER_NOT_WORKING = "Groomer is not working at this time !",
  INVALID_MEMBER_REQUEST = "Member request must be a short text !",
  BOOKING_NOT_FOUND = "Booking not found !",
  INVALID_STATUS_TRANSITION = "This booking status cannot be changed !",
  CANCEL_TOO_LATE = "It is too late to cancel this booking !",
  NO_SHOW_TOO_EARLY = "It is too early to mark this booking as no-show !",
  INVALID_GROOMER_NOTE = "Groomer note must be a short text !",

  // Admin mahsulot formasi ga oid xabarlar.
  INVALID_PRODUCT_INPUT = "Invalid product data !",

  // Order (do'kon buyurtmasi) ga oid xabarlar.
  PRODUCT_NOT_FOUND = "Product not found or not on sale !",
  INVALID_ORDER_ITEMS = "Order must contain a valid list of items !",
  INVALID_ITEM_QUANTITY = "Item quantity must be a positive whole number within the allowed limit !",
  OUT_OF_STOCK = "Not enough stock for this product !",
  ORDER_NOT_FOUND = "Order not found !",
  INVALID_ORDER_TRANSITION = "This order status cannot be changed !",

  // Pet (hayvon kartasi) ga oid xabarlar.
  PET_NOT_FOUND = "Pet not found !",
  PET_HAS_UPCOMING_BOOKINGS = "This pet has upcoming bookings. Cancel them first.",
  NOTIFICATION_NOT_FOUND = "Notification not found !",
  INVALID_DATE = "Invalid date !",
  VACCINE_NAME_REQUIRED = "Vaccine name is required !",
  FUTURE_VACCINATION_DATE = "Vaccination date cannot be in the future !",
  NEXT_DUE_BEFORE_VACCINATED = "Next due date must be after vaccination date !",
  // Ro'yxat so'rovlaridagi query parametr (page, limit, order, filter) noto'g'ri.
  INVALID_QUERY = "Invalid query parameter !",
}

// Error classidan meros olgan custom xato: ichida HTTP code va message saqlaydi.
class Errors extends Error {
  public code: HttpCode;
  public message: Message;

  // Kutilmagan (Errors bo'lmagan) xatolar uchun standart javob: 500 + "Something went wrong".
  static standard = {
    code: HttpCode.INTERNAL_SERVER_ERROR,
    message: Message.SOMETHING_WENT_WRONG,
  };

  constructor(code: HttpCode, message: Message) {
    super();
    this.code = code;
    this.message = message;
  }
}

export default Errors;
