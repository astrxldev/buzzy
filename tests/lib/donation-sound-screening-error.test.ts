import { expect, test } from "bun:test";
import { providerScreeningError, safeScreeningMessage } from "@/lib/donation-sound-screening-error";
import { parseSoundRecognition, SoundScreeningUnavailable } from "@/lib/donation-sound-screening";

test("provider error diagnostics retain status and reason while removing keys and URLs", async () => {
  const response = Response.json({ error: {
    status: "PERMISSION_DENIED",
    message: "Key secret-for-test failed at https://example.com?key=secret-for-test",
    errors: [{ reason: "accessNotConfigured" }],
  } }, { status: 403 });
  const error = await providerScreeningError("youtube_search", response, "secret-for-test");
  expect(error.diagnostics).toMatchObject({ stage: "youtube_search", reason: "http_error", http_status: 403, provider_code: "accessNotConfigured" });
  expect(error.diagnostics.provider_message).toContain("[redacted]");
  expect(JSON.stringify(error)).not.toContain("secret-for-test");
  expect(error.message).not.toContain("PERMISSION_DENIED");
});

test("non-JSON provider errors still report HTTP status", async () => {
  const error = await providerScreeningError("recognition", new Response("gateway failed", { status: 502 }), "key");
  expect(error.diagnostics).toMatchObject({ stage: "recognition", http_status: 502 });
});

test("ambiguous no-track response is identified in diagnostics instead of being discarded", () => {
  try {
    parseSoundRecognition({ success: 1, result: { error: "Invalid JSON or no track data" } });
    throw new Error("Expected rejection");
  } catch (error) {
    expect(error).toBeInstanceOf(SoundScreeningUnavailable);
    expect((error as SoundScreeningUnavailable).diagnostics).toEqual({ stage: "recognition", reason: "provider_error", provider_message: "Invalid JSON or no track data" });
  }
});

test("only bounded text diagnostics are retained", () => {
  expect(safeScreeningMessage({ audio: "private bytes" })).toBeUndefined();
  expect(safeScreeningMessage("x".repeat(1000))).toHaveLength(500);
  expect(safeScreeningMessage("api_key=private-token authorization=BearerToken")).not.toContain("private-token");
});
