"use server";

import { z } from "zod";
import { cancelCheckout, getCheckout } from "./astral-checkout";

export async function checkoutStatus(id: string) {
  return z.uuid().safeParse(id).success ? getCheckout(id) : null;
}

export async function cancelPayment(id: string) {
  return z.uuid().safeParse(id).success && cancelCheckout(id);
}
