"use server";

import { z } from "zod";
import { cancelCheckout, getCheckout } from "./astral-checkout";

import { cookies } from "next/headers";
import { getDiscordSession } from "@/app/(ui)/rubgram/api";
import { donationToken } from "./astral-pay";
import { primaryDb } from "./db";
import {
  astralCheckouts,
  endgameSubmissions,
  repairTickets,
} from "./db/schema";
import { eq, and } from "drizzle-orm";
async function allowed(id: string, donationOnly = false) {
  if (!z.uuid().safeParse(id).success) return false;
  const [row] = await primaryDb
    .select({ kind: astralCheckouts.kind, target: astralCheckouts.target })
    .from(astralCheckouts)
    .where(eq(astralCheckouts.id, id));
  if (!row) return false;
  if (row.kind === "donation")
    return (await cookies()).get("pay-" + id)?.value === donationToken(id);
  if (donationOnly) return false;
  const session = await getDiscordSession();
  if (!session) return false;
  const t = row.kind === "repair" ? repairTickets : endgameSubmissions;
  const [order] = await primaryDb
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.id, row.target), eq(t.user, session.uid)));
  return !!order;
}
export async function checkoutStatus(id: string, donationOnly = false) {
  return (await allowed(id, donationOnly)) ? getCheckout(id) : null;
}

export async function cancelPayment(id: string) {
  return (await allowed(id)) && cancelCheckout(id);
}
