import { test, expect, mock } from "bun:test";
const intent = crypto.randomUUID();
const id = crypto.randomUUID();
const event = {
  status: "paid" as const,
  account_idx: 0,
  amount: "100.00",
  payable_amount: "100.03",
  currency: "THB" as const,
  intent_id: intent,
  event_id: intent,
  closed_at: new Date().toISOString(),
};
const row = {
  id,
  kind: "donation",
  account: 0,
  amount: event.amount,
  payable: event.payable_amount,
  intent,
  state: "open",
  donation: { name: "Test", message: "Hello" },
};
const credits: number[] = [];
const pub = mock(async () => 1);
const tx = {
  select: () => ({
    from: () => ({ where: () => ({ for: async () => [{ ...row }] }) }),
  }),
  insert: () => ({
    values: (data: { amount: number }) => ({
      returning: async () => {
        credits.push(data.amount);
        return [data];
      },
    }),
  }),
  update: () => ({
    set: (data: object) => ({ where: async () => Object.assign(row, data) }),
  }),
};
let lock = Promise.resolve<unknown>(null);
mock.module("@/lib/db", () => ({
  primaryDb: {
    transaction: (fn: (t: typeof tx) => Promise<unknown>) =>
      (lock = lock.then(() => fn(tx))),
  },
}));
mock.module("@/lib/db/sse-endpoints", () => ({ sse: { donate: { pub } } }));
mock.module("@/lib/posthog-server", () => ({
  getPostHogClient: () => ({ capture: () => {} }),
}));
const { settleCheckout } = await import("@/lib/astral-checkout");
test("mismatched events never credit and concurrent retries credit requested amount once", async () => {
  for (const mismatch of [
    { account_idx: 1 },
    { amount: "100.03" },
    { payable_amount: "100.00" },
    { intent_id: crypto.randomUUID() },
  ]) {
    expect(await settleCheckout(id, { ...event, ...mismatch })).toBe(false);
  }
  expect(credits).toEqual([]);
  expect(
    await Promise.all([settleCheckout(id, event), settleCheckout(id, event)]),
  ).toEqual([true, true]);
  expect(credits).toEqual([100]);
  expect(pub).toHaveBeenCalledTimes(1);
  expect(await settleCheckout(id, { ...event, status: "expired" })).toBe(false);
});
