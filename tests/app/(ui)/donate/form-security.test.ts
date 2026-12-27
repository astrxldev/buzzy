import { beforeEach, expect, mock, test } from "bun:test";
import type { FormSubmitResult } from "@/components/form-submit";

// Run this focused test in its own process: auth, DB and external services are mocked.
let authorized = true;
const writes: unknown[] = [];
const publish = mock(() => Promise.resolve(1));
const startCheckout = mock(async (_input: unknown) => null);
const transaction = mock(async (fn: (tx: unknown) => Promise<unknown>) =>
  fn({
    insert: () => ({
      values: (value: object) => {
        writes.push(value);
        return {
          returning: async () => [{ id: "test", ...value }],
          onConflictDoUpdate: async () => {},
        };
      },
    }),
  }),
);
mock.module("@/lib/auth", () => ({ adminCheck: async () => authorized }));
mock.module("@/lib/db", () => ({ db: { transaction } }));
mock.module("@/lib/db/redis", () => ({ redis: null }));
mock.module("@/lib/db/sse-endpoints", () => ({
  sse: { donate: { pub: publish } },
}));
mock.module("@/lib/astral-checkout", () => ({ startCheckout }));
mock.module("@/lib/posthog-server", () => ({
  getPostHogClient: () => ({ capture: () => {} }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => {} }));
mock.module("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
mock.module("@/lib/api", () => ({
  getArtifactConfig: async () => ({ locked: false, donatePromptpay: true }),
}));
mock.module("@/components/cropper", () => ({ default: () => null }));
mock.module("@/app/(ui)/donate/sound-upload", () => ({
  DonationAmountInput: () => null,
  DonationSoundField: () => null,
}));

const { default: DonationForm } = await import("@/app/(ui)/donate/form");

async function action(manual = false) {
  const form = await DonationForm({ manual });
  return form.props.onSubmit as (data: FormData) => Promise<FormSubmitResult>;
}
function request(types: string[] = []) {
  const data = new FormData();
  data.set("name", "Security test");
  data.set("amount", "10");
  data.set("message", "Test");
  data.set("sendAlert", "true");
  for (const type of types) data.append("type", type);
  return data;
}
beforeEach(() => {
  authorized = true;
  writes.length = 0;
  publish.mockClear();
  transaction.mockClear();
  startCheckout.mockClear();
});

test("forged manual and legacy payment fields still require an Astral Pay checkout", async () => {
  const submit = await action();
  authorized = false;
  const data = request(["manual", "tmn", "pp"]);
  data.set("link", "https://example.com");
  data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
  await expect(submit(data)).rejects.toThrow("/donate/pay/");
  expect(startCheckout).toHaveBeenCalledTimes(1);
  expect(startCheckout).toHaveBeenCalledWith(
    expect.objectContaining({ kind: "donation", amount: 10 }),
  );
  expect(transaction).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
});

test("manual action rechecks authorization after the form was rendered", async () => {
  const submit = await action(true);
  authorized = false;
  await expect(submit(request())).rejects.toThrow("Unauthorized");
  expect(transaction).not.toHaveBeenCalled();
});

test("authorized manual action still saves and publishes without payment verification", async () => {
  const submit = await action(true);
  await expect(submit(request())).resolves.toMatchObject({
    reset: true,
    close: true,
  });
  expect(writes).toHaveLength(1);
  expect(startCheckout).not.toHaveBeenCalled();
  expect(publish).toHaveBeenCalledWith(
    "ping",
    expect.objectContaining({ amount: 10 }),
  );
});

test("ordinary public checkout amounts are limited to satang precision", async () => {
  const submit = await action();
  const data = request();
  data.set("amount", "10.001");
  await expect(submit(data)).resolves.toHaveProperty("error.where", "amount");
  expect(startCheckout).not.toHaveBeenCalled();
});
