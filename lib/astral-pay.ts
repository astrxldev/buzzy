import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const money = z.string().regex(/^\d+\.\d{2}$/);
const base = "https://pay.astrxl.dev/v1/payment-intents";
const intent = z.object({
  intent_id: z.uuid(),
  account_idx: z.number().int().nonnegative(),
  amount: money,
  payable_amount: money,
  currency: z.literal("THB"),
  cancel_url: z.url(),
  qr_payload: z.string().min(1),
  expires_at: z.iso.datetime({ offset: true }),
});
const event = intent
  .pick({
    intent_id: true,
    account_idx: true,
    amount: true,
    payable_amount: true,
    currency: true,
  })
  .extend({
    event_id: z.uuid(),
    status: z.enum(["paid", "expired"]),
    closed_at: z.iso.datetime({ offset: true }),
  });

export function merchantConfig() {
  const apiKey = process.env.ASTRAL_PAY_API_KEY;
  const account = z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().nonnegative())
    .safeParse(process.env.ASTRAL_PAY_ACCOUNT_IDX);
  const origin = new URL(process.env.BASE_URL ?? "").origin;
  if (!apiKey || !account.success || !process.env.ASTRAL_PAY_CALLBACK_KEY)
    throw new Error("Astral Pay configuration missing");
  return { apiKey, account: account.data, origin };
}

export class AstralResponseError extends Error {
  constructor(readonly status: number) {
    super(`Astral Pay HTTP ${status}`);
  }
}

export function astralClient(
  apiKey: string,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  const post = (url: string, data?: unknown) =>
    send(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: data === undefined ? undefined : JSON.stringify(data),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  return {
    async create(
      account: number,
      amount: string,
      timeout: number,
      callback: string,
    ) {
      const response = await post(base, {
        account_idx: account,
        amount,
        timeout_seconds: timeout,
        success_webhook_url: callback,
        timeout_webhook_url: callback,
      });
      if (response.status !== 201)
        throw new AstralResponseError(response.status);
      const result = intent.parse(await response.json());
      if (
        result.cancel_url !== base + "/" + result.intent_id + "/cancel" ||
        result.account_idx !== account ||
        result.amount !== amount
      )
        throw new Error("Astral Pay intent mismatch");
      return result;
    },
    async cancel(id: string) {
      const response = await post(`${base}/${z.uuid().parse(id)}/cancel`);
      if (!response.ok) throw new AstralResponseError(response.status);
      z.object({
        intent_id: z.literal(id),
        status: z.literal("cancelled"),
      }).parse(await response.json());
    },
  };
}

export function verifyAstralEvent(
  body: string,
  headers: Headers,
  key: string,
  now = Date.now(),
) {
  const stamp = headers.get("X-Timestamp") ?? "";
  const id = headers.get("Idempotency-Key") ?? "";
  const signature = headers.get("X-Signature") ?? "";
  if (
    !/^\d{13}$/.test(stamp) ||
    Math.abs(now - Number(stamp)) > 300000 ||
    !id ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return;
  const expected = createHmac("sha256", key)
    .update(`${stamp}.${id}.${body}`)
    .digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return;
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return;
  }
  const result = event.safeParse(payload);
  if (
    result.success &&
    result.data.event_id === result.data.intent_id &&
    z.uuid().safeParse(id).success
  )
    return result.data;
}

export function donationToken(id: string) {
  const key = process.env.ASTRAL_PAY_CALLBACK_KEY;
  if (!key) throw new Error("Missing checkout key");
  return createHmac("sha256", key)
    .update("donation:" + id)
    .digest("hex");
}
