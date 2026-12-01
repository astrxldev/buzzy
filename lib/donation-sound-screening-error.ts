const UNAVAILABLE = "ไม่สามารถตรวจสอบเสียงได้ในขณะนี้ กรุณาลองใหม่ภายหลัง หรือลบเสียงแล้วโดเนทด้วยเสียงเริ่มต้น";

export type ScreeningStage = "configuration" | "redis_reserve" | "recognition" | "youtube_search" | "youtube_details" | "youtube_lookup" | "redis_store" | "screening";

export type ScreeningDiagnostics = {
  stage: ScreeningStage;
  reason: string;
  http_status?: number;
  provider_code?: string;
  provider_message?: string;
};

export class SoundScreeningUnavailable extends Error {
  constructor(readonly diagnostics: ScreeningDiagnostics = { stage: "screening", reason: "unavailable" }) {
    super(UNAVAILABLE);
    this.name = "SoundScreeningUnavailable";
  }
}

/** Provider messages may echo request URLs or credentials. Never attach raw responses/errors. */
export function safeScreeningMessage(message: unknown, secrets: readonly string[] = []): string | undefined {
  if (typeof message !== "string") return undefined;
  let text = message;
  for (const secret of [...secrets, process.env.RAPIDAPI_KEY, process.env.COPYRIGHT_YOUTUBE_API_KEY, process.env.YOUTUBE_API_KEY]) {
    if (secret) text = text.split(secret).join("[redacted]");
  }
  return text.replace(/https?:\/\/[^\s"<>]+/gi, "[url]")
    .replace(/((?:api[_-]?key|x-rapidapi-key|authorization|token)\s*[=:]\s*)[^\s,;]+/gi, "$1[redacted]")
    .slice(0, 500);
}

export async function providerScreeningError(stage: ScreeningStage, response: Response, apiKey: string) {
  let data: {
    message?: unknown;
    error?: { status?: unknown; message?: unknown; errors?: { reason?: unknown }[] };
  } | undefined;
  try { data = await response.json(); } catch { /* HTTP status is still useful. */ }
  return new SoundScreeningUnavailable({
    stage,
    reason: "http_error",
    http_status: response.status,
    provider_code: safeScreeningMessage(data?.error?.errors?.[0]?.reason ?? data?.error?.status, [apiKey]),
    provider_message: safeScreeningMessage(data?.message ?? data?.error?.message, [apiKey]),
  });
}
