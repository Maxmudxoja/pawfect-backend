// LOGIN INPUT: /member/login va /admin/login uchun umumiy tekshiruv.
import Errors, { HttpCode, Message } from "../Errors";
import { LoginInput } from "../types/member";

// Body'dan faqat memberNick va memberPassword ni oladi. Ikkalasi bo'sh bo'lmagan satr bo'lishi shart, aks holda 400:
// {"memberNick": {"$ne": null}} kabi obyektlar bazaga query sifatida bormaydi va 500 bermaydi.
export function parseLoginInput(body: any): LoginInput {
  const memberNick = body?.memberNick;
  const memberPassword = body?.memberPassword;
  if (
    typeof memberNick !== "string" ||
    !memberNick.trim() ||
    typeof memberPassword !== "string" ||
    !memberPassword
  )
    throw new Errors(HttpCode.BAD_REQUEST, Message.BAD_REQUEST);

  return { memberNick: memberNick.trim(), memberPassword: memberPassword };
}
