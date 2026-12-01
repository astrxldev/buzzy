import type { DonationSound } from "./donation-sound";

const HOST = "shazam-api-audio-recognition-for-songs-music-metadata.p.rapidapi.com";
const PREFIX = "donation-sound-screening:v1:";
const WINDOW_MS = 31 * 24 * 60 * 60 * 1000;
const TTL = 7 * 24 * 60 * 60;
const UNAVAILABLE = "ไม่สามารถตรวจสอบเสียงได้ในขณะนี้ กรุณาลองใหม่ภายหลัง หรือลบเสียงแล้วโดเนทด้วยเสียงเริ่มต้น";

type ScreeningCache = {
  send(command: string, args: string[]): Promise<unknown>;
};

export type SoundScreeningResult =
  | { allowed: true }
  | { allowed: false; title: string; artist: string; youtubeUrl: string };

export class SoundScreeningUnavailable extends Error {
  constructor() {
    super(UNAVAILABLE);
  }
}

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

async function deadline<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SoundScreeningUnavailable()), 2000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function trackResult(title: string, artist: string): SoundScreeningResult {
  return {
    allowed: false,
    title,
    artist,
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${artist}`.trim())}`,
  };
}

/** Only explicit successful no-match responses pass; ambiguous provider errors fail closed. */
export function parseSoundRecognition(data: unknown): SoundScreeningResult {
  if (!data || typeof data !== "object" || !("success" in data) || data.success !== 1 || !("result" in data))
    throw new SoundScreeningUnavailable();
  if (data.result === null) return { allowed: true };
  const result = data.result;
  if (
    !result || typeof result !== "object" || "error" in result ||
    !("title" in result) || typeof result.title !== "string" ||
    !result.title.trim() || result.title.length > 500 ||
    !("subtitle" in result) || typeof result.subtitle !== "string" || result.subtitle.length > 500
  ) throw new SoundScreeningUnavailable();
  return trackResult(result.title.trim(), result.subtitle.trim());
}

export class DonationSoundScreening {
  constructor(
    private readonly cache: ScreeningCache | null,
    private readonly apiKey: string | undefined,
    private readonly fetcher: (input: string, init?: RequestInit) => Promise<Response> = fetch,
  ) {}

  async check(sound: DonationSound | null): Promise<SoundScreeningResult> {
    if (!sound) return { allowed: true };
    if (!this.cache || !this.apiKey) throw new SoundScreeningUnavailable();
    const resultKey = `${PREFIX}result:${sound.hash}`;
    const lockKey = `${PREFIX}lock:${sound.hash}`;
    const token = crypto.randomUUID();
    let reserved = false;
    try {
      const waitUntil = Date.now() + 20000;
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
          if (cached.allowed === false)
            return parseSoundRecognition({ success: 1, result: { title: cached.title, subtitle: cached.artist } });
          throw new SoundScreeningUnavailable();
        } else {
          throw new SoundScreeningUnavailable();
        }
      }
      const body = new FormData();
      body.set("audioFile", new Blob([new Uint8Array(sound.wav)], { type: "audio/wav" }), "sound.wav");
      const response = await this.fetcher(`https://${HOST}/detect_audio_by_post`, {
        method: "POST",
        headers: { "x-rapidapi-host": HOST, "x-rapidapi-key": this.apiKey },
        body,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new SoundScreeningUnavailable();
      const result = parseSoundRecognition(await response.json());
      const stored = await deadline(this.cache.send("EVAL", [
        STORE, "2", resultKey, lockKey, token, JSON.stringify(result), String(TTL),
      ]));
      if (Number(stored) !== 1) throw new SoundScreeningUnavailable();
      return result;
    } catch {
      // Never expose provider responses, credentials or network errors to the donor.
      throw new SoundScreeningUnavailable();
    } finally {
      if (reserved) {
        await deadline(this.cache.send("EVAL", [RELEASE, "1", lockKey, token])).catch(() => {});
      }
    }
  }
}
