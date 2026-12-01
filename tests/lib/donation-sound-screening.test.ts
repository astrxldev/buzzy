import { describe, expect, mock, test } from "bun:test";
import { DonationSoundScreening, parseSoundRecognition, SoundScreeningUnavailable } from "@/lib/donation-sound-screening";
import { parseDonationSound } from "@/lib/donation-sound";
import { encodeSoundWav } from "@/app/(ui)/donate/sound-audio";

const sound = parseDonationSound(Buffer.from(encodeSoundWav([new Float32Array(24000)], 24000, 0, 1, 1)));
const track = { success: 1, result: { title: "Song & <title>", subtitle: "Artist" } };
const risk = async () => "abcdefghijk";
const response = (data: unknown = track, status = 200) => Response.json(data, { status });

// Same distributed Redis interface as production; each command executes synchronously.
class FakeRedis {
  values = new Map<string, string>();
  locks = new Map<string, string>();
  requests = 0;
  offline = false;
  async send(command: string, args: string[]): Promise<unknown> {
    if (this.offline) throw new Error("offline");
    expect(command).toBe("EVAL");
    if (args[1] === "3") {
      if (this.values.has(args[2])) return this.values.get(args[2]);
      if (this.locks.has(args[3])) return "busy";
      if (this.requests >= 100) return "quota";
      this.locks.set(args[3], args[5]);
      this.requests++;
      return "reserved";
    }
    if (args[1] === "2") {
      if (this.locks.get(args[3]) !== args[4]) return 0;
      this.values.set(args[2], args[5]);
      this.locks.delete(args[3]);
      return 1;
    }
    if (this.locks.get(args[2]) === args[3]) this.locks.delete(args[2]);
    return 1;
  }
}

describe("recognition response boundary", () => {
  test("recognition identifies a recording without classifying copyright risk", () => {
    expect(parseSoundRecognition(track)).toEqual({ title: "Song & <title>", artist: "Artist" });
  });

  test("only an explicit successful null result passes", () => {
    expect(parseSoundRecognition({ success: 1, result: null })).toBeNull();
    for (const data of [null, {}, { success: 0, result: null }, { success: 1 },
      { success: 1, result: {} }, { success: 1, result: [] },
      { success: 1, result: { error: "Invalid JSON or no track data" } },
      { success: 1, result: { ...track.result, error: "failed" } }]) {
      expect(() => parseSoundRecognition(data)).toThrow(SoundScreeningUnavailable);
    }
  });
});

describe("donation screening", () => {
  test("default sound needs neither Redis nor a key", async () => {
    expect(await new DonationSoundScreening(null, undefined).check(null)).toEqual({ allowed: true });
  });

  test("uploads the exact validated WAV with server credentials", async () => {
    const cache = new FakeRedis();
    const fetcher = mock(async (url: string, init?: RequestInit) => {
      expect(url).toEndWith("/detect_audio_by_post");
      expect(new Headers(init?.headers).get("x-rapidapi-key")).toBe("test-key");
      const file = (init?.body as FormData).get("audioFile") as File;
      expect(file.type).toBe("audio/wav");
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(sound.wav));
      return response();
    });
    const screening = new DonationSoundScreening(cache, "test-key", fetcher, risk);
    expect((await screening.check(sound)).allowed).toBe(false);
    expect((await screening.check(sound)).allowed).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(cache.requests).toBe(1);
    expect(cache.locks.size).toBe(0);
  });

  test("replicas share results and combine concurrent checks of identical audio", async () => {
    const cache = new FakeRedis();
    const fetcher = mock(async () => response());
    const a = new DonationSoundScreening(cache, "key", fetcher, risk);
    const b = new DonationSoundScreening(cache, "key", fetcher, risk);
    const results = await Promise.all([a.check(sound), b.check(sound)]);
    expect(results[0]).toEqual(results[1]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test("caches successful unmatched results", async () => {
    const cache = new FakeRedis();
    const fetcher = mock(async () => response({ success: 1, result: null }));
    const screening = new DonationSoundScreening(cache, "key", fetcher, risk);
    expect(await screening.check(sound)).toEqual({ allowed: true });
    expect(await screening.check(sound)).toEqual({ allowed: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test("reserves the last slot atomically and blocks request 101", async () => {
    const cache = new FakeRedis();
    cache.requests = 99;
    const fetcher = mock(async () => response());
    const screening = new DonationSoundScreening(cache, "key", fetcher, risk);
    const other = { ...sound, hash: "b".repeat(64) };
    const results = await Promise.allSettled([screening.check(sound), screening.check(other)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(cache.requests).toBe(100);
    expect(fetcher).toHaveBeenCalledTimes(1);
    // Previously screened audio remains available after quota exhaustion.
    expect((await screening.check(sound)).allowed).toBe(false);
  });

  test("provider failures consume quota, release locks, and never cache an approval", async () => {
    for (const fetcher of [
      async () => response({}, 429),
      async () => response({ success: 1, result: { error: "Invalid JSON or no track data" } }),
      async () => new Response("invalid JSON"),
      async () => { throw new DOMException("timed out", "TimeoutError"); },
    ]) {
      const cache = new FakeRedis();
      await expect(new DonationSoundScreening(cache, "key", fetcher, risk).check(sound)).rejects.toThrow(SoundScreeningUnavailable);
      expect(cache.requests).toBe(1);
      expect(cache.values.size).toBe(0);
      expect(cache.locks.size).toBe(0);
    }
  });

  test("missing key, missing Redis and Redis outage cannot bypass screening", async () => {
    const offline = new FakeRedis();
    offline.offline = true;
    for (const screening of [new DonationSoundScreening(null, "key"),
      new DonationSoundScreening(new FakeRedis(), undefined), new DonationSoundScreening(offline, "key")]) {
      await expect(screening.check(sound)).rejects.toThrow(SoundScreeningUnavailable);
    }
  });
});


test("recognized songs with unknown YouTube risk pass and are cached", async () => {
  const cache = new FakeRedis();
  const lookup = mock(async () => null);
  const fetcher = mock(async () => response());
  const screening = new DonationSoundScreening(cache, "key", fetcher, lookup);
  expect(await screening.check(sound)).toEqual({ allowed: true });
  expect(await screening.check(sound)).toEqual({ allowed: true });
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("blocked song links directly to the upload with the risk signal", async () => {
  const result = await new DonationSoundScreening(new FakeRedis(), "key", async () => response(), risk).check(sound);
  expect(result).toMatchObject({ allowed: false, youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk" });
});

test("YouTube service failures are unavailable, never cached as unknown approvals", async () => {
  const cache = new FakeRedis();
  const screening = new DonationSoundScreening(cache, "key", async () => response(), async () => { throw new Error("quota exceeded"); });
  await expect(screening.check(sound)).rejects.toThrow(SoundScreeningUnavailable);
  expect(cache.values.size).toBe(0);
  expect(cache.requests).toBe(1);
});

test("old recognized-song blocks are ignored without resetting request usage", async () => {
  const cache = new FakeRedis();
  cache.values.set(`donation-sound-screening:v1:result:${sound.hash}`, JSON.stringify({ allowed: false, title: "old song", artist: "old artist" }));
  cache.requests = 50;
  const screening = new DonationSoundScreening(cache, "key", async () => response(), async () => null);
  expect(await screening.check(sound)).toEqual({ allowed: true });
  expect(cache.requests).toBe(51);
});
