"use server";

import { env } from "bun";
import { generatePromptPayPayload } from "@/lib/promptpay";

const { PROMPTPAY_IDENTIFIER, PROMPTPAY_TYPE } = env;
if (!PROMPTPAY_IDENTIFIER || !PROMPTPAY_TYPE)
  console.error("Warning: Missing PromptPay configuration!");

export async function generateQrcode(amount: number | string) {
  return generatePromptPayPayload({
    identifier: {
      type: PROMPTPAY_TYPE! as "mobile" | "nationalId" | "ewallet",
      value: PROMPTPAY_IDENTIFIER!,
    },
    amount,
  });
}
