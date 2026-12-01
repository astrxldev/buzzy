import type { DonationSound } from "./donation-sound";
import { findYouTubeClaimRisk } from "./youtube-song-risk";
import { type ScreeningStage, SoundScreeningUnavailable, providerScreeningError, safeScreeningMessage } from "./donation-sound-screening-error";
export { SoundScreeningUnavailable } from "./donation-sound-screening-error";

const HOST = "shazam-api-audio-recognition-for-songs-music-metadata.p.rapidapi.com";
const PREFIX = "donation-sound-screening:v1:";
const WINDOW_MS = 31 * 24 * 60 * 60 * 1000;
const TTL = 7 * 24 * 60 * 60;

type ScreeningCache = {
  send(command: string, args: string[]): Promise<unknown>;
};

export type SoundScreeningResult =
  | { allowed: true }
  | { allowed: false; title: string; artist: string; youtubeUrl: string };

// Reservation, quota accounting and duplicate suppression must be atomic across replicas.
const RESERVE = `
local cached = redis.call("GET", KEYS[1])
if cached then return cached end
if redis.call("EXISTS", KEYS[2]) == 1 then return "busy" end
local time = redis.call("TIME")
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
redis.call("ZREMRANGEBYSCORE", KEYS[3], "-inf", now - tonumber(ARGV[2]))
if redis.call("ZCARD", KEYS[3]) >= 100 then return "quota" end
redis.call("SET", KEYS[2], ARGV[1], "PX", 35000)
redis.call("ZADD", KEYS[3], now, ARGV[1])
redis.call("PEXPIRE", KEYS[3], ARGV[2])
return "reserved"
`;

const STORE = `
if redis.call("GET", KEYS[2]) ~= ARGV[1] then return 0 end
redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
redis.call("DEL", KEYS[2])
return 1
`;

const RELEASE = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
end
return 0
`;

async function deadline<T>(operation: Promise<T>, timeout = 2000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SoundScreeningUnavailable({ stage: "screening", reason: "timeout" })), timeout);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function trackResult(title: string, artist: string, videoId: string): SoundScreeningResult {
  return {
    allowed: false,
    title,
    artist,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

/** No identified song is unknown; ambiguous provider errors remain unavailable. */
export function parseSoundRecognition(data: unknown, apiKey = ""): { title: string; artist: string } | null {
  if (!data || typeof data !== "object" || !("success" in data) || data.success !== 1 || !("result" in data))
    throw new SoundScreeningUnavailable({ stage: "recognition", reason: "invalid_response" });
  if (data.result === null) return null;
  const result = data.result;
  if (result && typeof result === "object" && "error" in result) {
    throw new SoundScreeningUnavailable({
      stage: "recognition", reason: "provider_error",
      provider_message: safeScreeningMessage(result.error, [apiKey]),
    });
  }
  if (
    !result || typeof result !== "object" || "error" in result ||
    !("title" in result) || typeof result.title !== "string" ||
    !result.title.trim() || result.title.length > 500 ||
    !("subtitle" in result) || typeof result.subtitle !== "string" || result.subtitle.length > 500
  ) throw new SoundScreeningUnavailable({ stage: "recognition", reason: "invalid_track" });
  return { title: result.title.trim(), artist: result.subtitle.trim() };
}

export class DonationSoundScreening {
  constructor(
    private readonly cache: ScreeningCache | null,
    private readonly apiKey: string | undefined,
    private readonly fetcher: (input: string, init?: RequestInit) => Promise<Response> = fetch,
    private readonly riskLookup: (title: string, artist: string) => Promise<string | null> = findYouTubeClaimRisk,
  ) {}

  async check(sound: DonationSound | null): Promise<SoundScreeningResult> {
    if (!sound) return { allowed: true };
    if (!this.apiKey) throw new SoundScreeningUnavailable({ stage: "configuration", reason: "missing_rapidapi_key" });
    if (!this.cache) throw new SoundScreeningUnavailable({ stage: "configuration", reason: "missing_redis_client" });
    // Invalidate the old "all recognized songs are blocked" verdicts, retaining the quota ledger.
    const resultKey = `${PREFIX}result:v2:${sound.hash}`;
    const lockKey = `${PREFIX}lock:v2:${sound.hash}`;
    const token = crypto.randomUUID();
    let reserved = false;
    let stage: ScreeningStage = "redis_reserve";
    try {
      const waitUntil = Date.now() + 30000;
      while (!reserved) {
        const state = await deadline(this.cache.send("EVAL", [
          RESERVE, "3", resultKey, lockKey, `${PREFIX}requests`, token, String(WINDOW_MS),
        ]));
        if (state === "reserved") {
          reserved = true;
        } else if (state === "busy" && Date.now() < waitUntil) {
          await new Promise((resolve) => setTimeout(resolve, 150));
        } else if (typeof state === "string" && state.startsWith("{")) {
          const cached = JSON.parse(state);
          // Reconstruct links locally rather than trusting a stored URL.
          if (cached.allowed === true) return { allowed: true };
          if (cached.allowed === false && typeof cached.youtubeUrl === "string") {
            const id = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(cached.youtubeUrl)?.[1];
            const song = parseSoundRecognition({ success: 1, result: { title: cached.title, subtitle: cached.artist } });
            if (id && song) return trackResult(song.title, song.artist, id);
          }
          throw new SoundScreeningUnavailable({ stage, reason: "invalid_cached_result" });
        } else {
          throw new SoundScreeningUnavailable({ stage, reason: state === "quota" ? "quota_exhausted" : state === "busy" ? "duplicate_check_timeout" : "unexpected_redis_response" });
        }
      }
      const body = new FormData();
      body.set("audioFile", new Blob([new Uint8Array(sound.wav)], { type: "audio/wav" }), "sound.wav");
      stage = "recognition";
      const response = await this.fetcher(`https://${HOST}/detect_audio_by_post`, {
        method: "POST",
        headers: { "x-rapidapi-host": HOST, "x-rapidapi-key": this.apiKey },
        body,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw await providerScreeningError(stage, response, this.apiKey);
      const song = parseSoundRecognition(await response.json(), this.apiKey);
      stage = "youtube_lookup";
      const id = song ? await deadline(this.riskLookup(song.title, song.artist), 10000) : null;
      if (id !== null && !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new SoundScreeningUnavailable();
      const result: SoundScreeningResult = song && id
        ? trackResult(song.title, song.artist, id)
        : { allowed: true };
      stage = "redis_store";
      const stored = await deadline(this.cache.send("EVAL", [
        STORE, "2", resultKey, lockKey, token, JSON.stringify(result), String(TTL),
      ]));
      if (Number(stored) !== 1) throw new SoundScreeningUnavailable({ stage, reason: "lock_lost" });
      return result;
    } catch (error) {
      // Never expose provider responses, credentials or network errors to the donor.
      if (error instanceof SoundScreeningUnavailable) {
        if (error.diagnostics.stage === "screening")
          throw new SoundScreeningUnavailable({ ...error.diagnostics, stage });
        throw error;
      }
      throw new SoundScreeningUnavailable({ stage, reason: error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name) ? "timeout" : error instanceof SyntaxError ? "invalid_json" : "request_failed" });
    } finally {
      if (reserved) {
        await deadline(this.cache.send("EVAL", [RELEASE, "1", lockKey, token])).catch(() => {});
      }
    }
  }
}
