import { beforeEach, expect, mock, spyOn, test } from "bun:test";
import type { FormSubmitResult } from "@/components/form-submit";
import { DonationSoundScreening, SoundScreeningUnavailable } from "@/lib/donation-sound-screening";
import { encodeSoundWav } from "@/app/(ui)/donate/sound-audio";

// Run this focused test in its own process: auth, DB and external services are mocked.
let authorized = true;
const writes: unknown[] = [];
const publish = mock(() => Promise.resolve(1));
const capture = mock(() => {});
const captureException = mock(() => {});
const checkSlip = mock(async () => ({
  success: false,
  code: "REJECTED",
  message: "Invalid slip",
}));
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
mock.module("@/lib/payment", () => ({ checkSlip }));
mock.module("@/lib/posthog-server", () => ({
  getPostHogClient: () => ({ capture, captureException }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => {} }));
mock.module("@/lib/api", () => ({
  getArtifactConfig: async () => ({ locked: false }),
}));
mock.module("#/assets/tmn.webp", () => ({ default: "tmn.webp" }));
mock.module("@/components/cropper", () => ({ default: () => null }));
mock.module("@/app/(ui)/rubgram/admin/@modal/manual/client", () => ({
  SlipUpload: () => null,
}));
mock.module("@/app/(ui)/rubgram/client", () => ({
  DownloadButton: () => null,
}));
mock.module("@/app/(ui)/donate/ppqr", () => ({ DynamicPPQR: () => null }));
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
  checkSlip.mockClear();
  capture.mockClear();
  captureException.mockClear();
});

for (const types of [
  ["pp", "manual"],
  ["manual", "pp"],
  ["pp", "pp"],
]) {
  test(`public action rejects duplicate payment types: ${types.join(", ")}`, async () => {
    const submit = await action();
    authorized = false;
    await expect(submit(request(types))).resolves.toHaveProperty(
      "error.where",
      "type",
    );
    expect(transaction).not.toHaveBeenCalled();
    expect(checkSlip).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
    expect(writes).toHaveLength(0);
  });
}

test("public action rejects a single forged manual type", async () => {
  const submit = await action();
  authorized = false;
  await expect(submit(request(["manual"]))).rejects.toThrow("Unauthorized");
  expect(transaction).not.toHaveBeenCalled();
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
  expect(checkSlip).not.toHaveBeenCalled();
  expect(publish).toHaveBeenCalledWith(
    "ping",
    expect.objectContaining({ amount: 10 }),
  );
});

test("ordinary public PromptPay submission still checks the slip", async () => {
  const submit = await action();
  const data = request(["pp"]);
  data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
  await expect(submit(data)).resolves.toHaveProperty("error.where", "slip");
  expect(checkSlip).toHaveBeenCalledTimes(1);
  expect(writes).toHaveLength(0);
  expect(publish).not.toHaveBeenCalled();
});

for (const manual of [false]) {
  test(`${manual ? "manual" : "public"} donation rejects a detected risk signal before any payment or writes`, async () => {
    const screening = spyOn(DonationSoundScreening.prototype, "check").mockResolvedValue({
      allowed: false, title: "Detected song", artist: "Artist",
      youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    });
    try {
      const submit = await action(manual);
      const data = request(manual ? [] : ["pp"]);
      data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
      data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
      const result = await submit(data);
      expect(result).toHaveProperty("error.where", "sound");
      expect(result).toHaveProperty("error.link.href", "https://www.youtube.com/watch?v=abcdefghijk");
      expect(transaction).not.toHaveBeenCalled();
      expect(checkSlip).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    } finally {
      screening.mockRestore();
    }
  });
}

test("screening outage rejects public sound before payment and offers no detected-song link", async () => {
  const screening = spyOn(DonationSoundScreening.prototype, "check").mockRejectedValue(new SoundScreeningUnavailable());
  try {
    const submit = await action();
    const data = request(["pp"]);
    data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
    data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
    const result = await submit(data);
    expect(result).toHaveProperty("error.where", "sound");
    expect(result).not.toHaveProperty("error.link");
    expect(transaction).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  } finally {
    screening.mockRestore();
  }
});


test("authorized manual sound bypasses recognition even when the provider is unavailable", async () => {
  const screening = spyOn(DonationSoundScreening.prototype, "check").mockRejectedValue(new SoundScreeningUnavailable());
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    const submit = await action(true);
    const data = request();
    data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
    expect(await submit(data)).toMatchObject({ reset: true, close: true });
    expect(screening).not.toHaveBeenCalled();
    expect(writes).toHaveLength(1);
    expect(publish).toHaveBeenCalled();
  } finally {
    screening.mockRestore();
    log.mockRestore();
  }
});

test("manual sound still requires a valid WAV before saving", async () => {
  const screening = spyOn(DonationSoundScreening.prototype, "check");
  try {
    const submit = await action(true);
    const data = request();
    data.set("sound", new File(["invalid WAV"], "sound.wav"));
    expect(await submit(data)).toHaveProperty("error.where", "sound");
    expect(screening).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  } finally {
    screening.mockRestore();
  }
});


test("public donation with unknown music risk proceeds to slip verification", async () => {
  const screening = spyOn(DonationSoundScreening.prototype, "check").mockResolvedValue({ allowed: true });
  try {
    const submit = await action();
    const data = request(["pp"]);
    data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
    data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
    // The mocked slip is invalid, but the sound must not prevent payment verification.
    expect(await submit(data)).toHaveProperty("error.where", "slip");
    expect(checkSlip).toHaveBeenCalledTimes(1);
    expect(screening).toHaveBeenCalledTimes(1);
  } finally {
    screening.mockRestore();
  }
});


test("screening diagnostics reach PostHog without changing the donor error", async () => {
  const diagnostics = { stage: "youtube_search" as const, reason: "http_error", http_status: 403, provider_code: "accessNotConfigured", provider_message: "API is disabled" };
  const screening = spyOn(DonationSoundScreening.prototype, "check").mockRejectedValue(new SoundScreeningUnavailable(diagnostics));
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    const submit = await action();
    const data = request(["pp"]);
    data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
    data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
    const result = await submit(data);
    expect(result).toHaveProperty("error.where", "sound");
    expect(JSON.stringify(result)).not.toContain("API is disabled");
    expect(capture).toHaveBeenCalledWith(expect.objectContaining({ event: "donation_sound_screening_failed", properties: expect.objectContaining(diagnostics) }));
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), expect.any(String), expect.objectContaining(diagnostics));
    expect(checkSlip).not.toHaveBeenCalled();
  } finally {
    screening.mockRestore();
    log.mockRestore();
  }
});

test("PostHog outage cannot replace the donor screening error", async () => {
  const screening = spyOn(DonationSoundScreening.prototype, "check").mockRejectedValue(new SoundScreeningUnavailable({ stage: "configuration", reason: "missing_rapidapi_key" }));
  const log = spyOn(console, "error").mockImplementation(() => {});
  capture.mockImplementationOnce(() => { throw new Error("telemetry offline"); });
  try {
    const submit = await action();
    const data = request(["pp"]);
    data.set("slip", new File(["test"], "slip.png", { type: "image/png" }));
    data.set("sound", new File([encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)], "sound.wav"));
    expect(await submit(data)).toHaveProperty("error.where", "sound");
    expect(checkSlip).not.toHaveBeenCalled();
  } finally {
    screening.mockRestore();
    log.mockRestore();
  }
});
