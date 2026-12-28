import { and, eq, inArray, isNull, not, sql } from "drizzle-orm";
import {
  AstralResponseError,
  astralClient,
  merchantConfig,
  type verifyAstralEvent,
} from "./astral-pay";
import { getPostHogClient } from "./posthog-server";
import { primaryDb } from "./db";
import {
  astralCheckouts,
  donations,
  endgameSubmissions,
  repairTickets,
  submissions,
} from "./db/schema";
import { sse } from "./db/sse-endpoints";

type Checkout = typeof astralCheckouts.$inferSelect;
type Transaction = Parameters<Parameters<typeof primaryDb.transaction>[0]>[0];
const active = ["creating", "open"] as const;
const unavailable = "ไม่สามารถสร้างรายการชำระเงินได้";
export const noActiveCheckout = (
  kind: Checkout["kind"],
  target: typeof repairTickets.id | typeof endgameSubmissions.id,
) =>
  sql`not exists (select 1 from ${astralCheckouts} where kind = ${kind} and target = ${target} and state in ('creating', 'open'))`;

export async function getCheckout(id: string) {
  const [row] = await primaryDb
    .select()
    .from(astralCheckouts)
    .where(eq(astralCheckouts.id, id));
  if (!row) return null;
  return {
    id: row.id,
    state: row.state,
    amount: row.payable,
    requested: row.amount,
    qr: row.qr,
    expires: row.expires.toISOString(),
  };
}

export async function getOrderCheckout(
  kind: "repair" | "rubgram",
  target: string,
) {
  const [row] = await primaryDb
    .select({ id: astralCheckouts.id })
    .from(astralCheckouts)
    .where(
      and(
        eq(astralCheckouts.kind, kind),
        eq(astralCheckouts.target, target),
        inArray(astralCheckouts.state, active),
      ),
    );
  return row ? getCheckout(row.id) : null;
}

export async function startCheckout(input: {
  id: string;
  kind: Checkout["kind"];
  target: string;
  amount: number;
  deadline: Date;
  donation?: Checkout["donation"];
  owner?: string;
}) {
  const { id, kind, target, donation } = input;
  const { apiKey, account, origin } = merchantConfig();
  const row = await primaryDb.transaction(async (tx) => {
    const amount = input.amount.toFixed(2);
    const expires = input.deadline;
    if (
      !Number.isFinite(input.amount) ||
      input.amount <= 0 ||
      expires.getTime() - Date.now() < 3000
    )
      throw new Error(unavailable);
    if (kind !== "donation") {
      const t = kind === "rubgram" ? endgameSubmissions : repairTickets;
      const [order] = await tx
        .select({ price: t.price, expires: t.expires })
        .from(t)
        .where(
          and(
            eq(t.id, target),
            eq(t.user, input.owner ?? ""),
            not(t.paid),
            kind === "rubgram"
              ? not(endgameSubmissions.deleted)
              : eq(repairTickets.status, "pending"),
          ),
        )
        .for("update");
      if (
        !order?.expires ||
        order.expires.getTime() !== expires.getTime() ||
        order.price !== input.amount
      )
        throw new Error(unavailable);
    }
    const [saved] = await tx
      .insert(astralCheckouts)
      .values({
        id,
        kind,
        target,
        account,
        amount,
        expires,
        state: "creating",
        donation,
      })
      .onConflictDoNothing()
      .returning();
    return saved;
  });
  if (!row) {
    const [existing] = await primaryDb
      .select({ id: astralCheckouts.id })
      .from(astralCheckouts)
      .where(
        and(
          eq(astralCheckouts.kind, kind),
          eq(astralCheckouts.target, target),
          inArray(astralCheckouts.state, active),
        ),
      );
    return await getCheckout(existing?.id ?? id);
  }
  try {
    const timeout = Math.max(
      1,
      Math.floor((row.expires.getTime() - Date.now()) / 1000),
    );
    const result = await astralClient(apiKey).create(
      account,
      row.amount,
      timeout,
      `${origin}/api/astral-pay/${id}`,
    );
    await primaryDb
      .update(astralCheckouts)
      .set({
        intent: result.intent_id,
        payable: result.payable_amount,
        qr: result.qr_payload,
        expires: new Date(result.expires_at),
        state: "open",
      })
      .where(
        and(eq(astralCheckouts.id, id), eq(astralCheckouts.state, "creating")),
      );
  } catch (error) {
    // The browser only receives a QR after the open state commits.
    await primaryDb
      .update(astralCheckouts)
      .set({ state: "failed", donation: null })
      .where(
        and(eq(astralCheckouts.id, id), eq(astralCheckouts.state, "creating")),
      );
    console.warn(
      "Astral checkout creation",
      error instanceof AstralResponseError ? error.status : "unconfirmed",
    );
  }
  return getCheckout(id);
}

export async function cancelCheckout(id: string) {
  const { apiKey } = merchantConfig();
  return primaryDb.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(astralCheckouts)
      .where(eq(astralCheckouts.id, id))
      .for("update");
    if (!row || row.state === "creating" || row.state === "paid") return false;
    if (row.state !== "open") return true;
    if (!row.intent) return false;
    try {
      await astralClient(apiKey).cancel(row.intent);
    } catch {
      return false;
    }
    await tx
      .update(astralCheckouts)
      .set({ state: "cancelled", qr: null, donation: null })
      .where(eq(astralCheckouts.id, id));
    return true;
  });
}

export async function cancelOrderCheckout(
  kind: "repair" | "rubgram",
  target: string,
) {
  const [current] = await primaryDb
    .select({ id: astralCheckouts.id })
    .from(astralCheckouts)
    .where(
      and(
        eq(astralCheckouts.kind, kind),
        eq(astralCheckouts.target, target),
        inArray(astralCheckouts.state, active),
      ),
    );
  return !current || cancelCheckout(current.id);
}

async function fulfill(tx: Transaction, row: Checkout, intent: string) {
  if (row.kind === "donation" && row.donation) {
    const { image, ...details } = row.donation;
    const [donation] = await tx
      .insert(donations)
      .values({
        id: row.id,
        ...details,
        image: image ? Buffer.from(image, "base64") : undefined,
        amount: Number(row.amount),
        lastPing: new Date(),
      })
      .returning();
    if (details.uid) {
      await tx
        .insert(submissions)
        .values({
          name: details.name,
          comment: details.message,
          uid: details.uid,
          queue: null as unknown as undefined,
        })
        .onConflictDoUpdate({
          target: submissions.uid,
          set: {
            comment: sql`${submissions.comment} || ${"\n"}::text || ${details.message}::text`,
            promoted: true,
          },
        });
    }
    return donation;
  }
  if (row.kind === "donation") throw new Error("Missing donation");
  const t = row.kind === "rubgram" ? endgameSubmissions : repairTickets;
  const [updated] = await tx
    .update(t)
    .set({ astralIntentId: intent })
    .where(
      and(
        eq(t.id, row.target),
        isNull(t.astralIntentId),
        not(t.paid),
        row.kind === "rubgram"
          ? not(endgameSubmissions.deleted)
          : eq(repairTickets.status, "pending"),
      ),
    )
    .returning({ id: t.id });
  if (!updated) throw new Error("Astral Pay order unavailable");
}

export async function settleCheckout(
  id: string,
  event: NonNullable<ReturnType<typeof verifyAstralEvent>>,
) {
  const result = await primaryDb.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(astralCheckouts)
      .where(eq(astralCheckouts.id, id))
      .for("update");
    if (
      !row ||
      row.account !== event.account_idx ||
      row.amount !== event.amount ||
      (row.intent && row.intent !== event.intent_id) ||
      (row.payable && row.payable !== event.payable_amount)
    )
      return false;
    if (row.state === event.status) return true;
    if (row.state !== "open" && !(row.state === "failed" && row.intent))
      return false;
    const donation =
      event.status === "paid"
        ? await fulfill(tx, row, event.intent_id)
        : undefined;
    await tx
      .update(astralCheckouts)
      .set({
        state: event.status,
        intent: event.intent_id,
        payable: event.payable_amount,
        qr: null,
        donation: null,
      })
      .where(eq(astralCheckouts.id, id));
    return { donation, row };
  });
  if (typeof result === "boolean") return result;
  if (result.donation) {
    const d = result.donation;
    getPostHogClient().capture({
      distinctId: d.id,
      event: "donation_completed",
      properties: {
        amount: d.amount,
        payment_method: "pp",
        artifact: !!d.uid,
        has_image: !!d.image,
        on_screen: true,
      },
    });
    void sse.donate
      .pub("ping", {
        id: d.id,
        name: d.name,
        amount: d.amount,
        message: d.message ?? "",
        sound: d.sound,
        image: d.image
          ? `data:image/webp;base64,${d.image.toString("base64")}`
          : undefined,
      })
      .catch(() => console.warn("Donation notification unavailable"));
  } else if (result.row.kind === "rubgram") {
    if (event.status === "paid")
      getPostHogClient().capture({
        distinctId: result.row.target,
        event: "rubgram_payment_completed",
        properties: { submission_id: result.row.target },
      });
    void sse.rubgram
      .pub(
        "update",
        event.status === "paid"
          ? { type: "paid", sub: result.row.target }
          : { type: "expire" },
      )
      .catch(() => console.warn("Rubgram notification unavailable"));
  } else if (result.row.kind === "repair") {
    void sse.repair
      .pub("update", null)
      .catch(() => console.warn("Repair notification unavailable"));
  }
  return true;
}

export async function releaseStaleCheckouts() {
  const stale = await primaryDb
    .update(astralCheckouts)
    .set({
      state: "failed",
      qr: null,
      donation: sql`case when intent is null then null else donation end`,
    })
    .where(
      sql.raw(
        "(state='creating' and expires < now()) or (state='open' and expires < now()-interval '10 minutes')",
      ),
    )
    .returning({ intent: astralCheckouts.intent });
  for (const row of stale)
    if (row.intent)
      console.warn("Astral Pay missing callback, reconcile intent", row.intent);
}
