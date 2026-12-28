import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { verifyAstralEvent, astralClient } from "@/lib/astral-pay";
const id = crypto.randomUUID(),
  now = Date.now(),
  stamp = String(now);
const base = {
  intent_id: id,
  account_idx: 0,
  amount: "100.00",
  payable_amount: "100.03",
  currency: "THB",
};
for (const status of ["expired", "paid"] as const)
  test("authenticated " + status, () => {
    const body = JSON.stringify({
      ...base,
      status,
      event_id: id,
      closed_at: new Date().toISOString(),
    });
    const headers = new Headers({
      "X-Timestamp": stamp,
      "Idempotency-Key": id,
      "X-Signature": createHmac("sha256", "test")
        .update(stamp + "." + id + "." + body)
        .digest("hex"),
    });
    expect(verifyAstralEvent(body, headers, "test", now)?.status).toBe(status);
    expect(verifyAstralEvent(body + " ", headers, "test", now)).toBeUndefined();
    expect(
      verifyAstralEvent(body, headers, "test", now + 300001),
    ).toBeUndefined();
    expect(verifyAstralEvent(body, headers, "wrong", now)).toBeUndefined();
  });
test("adjusted QR preserves requested amount", async () => {
  const send = async () =>
    Response.json(
      {
        ...base,
        qr_payload: "qr",
        cancel_url:
          "https://pay.astrxl.dev/v1/payment-intents/" + id + "/cancel",
        expires_at: new Date().toISOString(),
      },
      { status: 201 },
    );
  const client = astralClient("test", send);
  expect(
    await client.create(0, "100.00", 60, "https://example.org"),
  ).toMatchObject(base);
  await expect(
    client.create(0, "90.00", 60, "https://example.org"),
  ).rejects.toThrow();
});
