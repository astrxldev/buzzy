import { expect, mock, test } from "bun:test";
import { findYouTubeClaimRisk } from "@/lib/youtube-song-risk";

const id = "abcdefghijk";
const matching = { title: "Artist - Example Song (Official Audio)", channelTitle: "Artist - Topic" };
const search = (snippet = matching) => ({ items: [{ id: { videoId: id }, snippet }] });
const videos = (licensedContent: boolean | undefined, snippet = matching, videoId = id) => ({
  items: [{ id: videoId, snippet, contentDetails: { licensedContent } }],
});
function fixture(results: unknown, details: unknown) {
  return mock(async (input: string) => Response.json(new URL(input).pathname.endsWith("/search") ? results : details));
}

test("matched partner-claimed upload returns its exact video ID", async () => {
  const fetcher = fixture(search(), videos(true));
  expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fetcher)).toBe(id);
  expect(fetcher).toHaveBeenCalledTimes(2);
  const query = new URL(fetcher.mock.calls[0][0]);
  expect(query.searchParams.get("q")).toBe("Example Song Artist");
  expect(query.searchParams.get("type")).toBe("video");
});

test("false or absent licensedContent is unknown and passes", async () => {
  for (const flag of [false, undefined]) {
    expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fixture(search(), videos(flag)))).toBeNull();
  }
});

test("no search results is unknown and does not request video details", async () => {
  const fetcher = fixture({ items: [] }, videos(true));
  expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fetcher)).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("unrelated songs, wrong artists and derivative versions do not cause blocks", async () => {
  for (const snippet of [
    { title: "Artist - Different Song", channelTitle: "Artist" },
    { title: "Other Artist - Example Song", channelTitle: "Unrelated" },
    { title: "Artist - Example Song cover", channelTitle: "Artist" },
    { title: "Artist - Example Song (slowed)", channelTitle: "Artist" },
  ]) {
    const fetcher = fixture(search(snippet), videos(true, snippet));
    expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  }
});

test("Topic channel can supply the artist, including non-Latin names", async () => {
  const snippet = { title: "เพลงตัวอย่าง", channelTitle: "ศิลปิน - Topic" };
  expect(await findYouTubeClaimRisk("เพลงตัวอย่าง", "ศิลปิน", "key", fixture(search(snippet), videos(true, snippet)))).toBe(id);
});

test("HTML entities are decoded for matching and primary collaborator can match", async () => {
  const snippet = { title: "Song &amp; Sound (Official Audio)", channelTitle: "Artist - Topic" };
  expect(await findYouTubeClaimRisk("Song & Sound", "Artist, Guest", "key", fixture(search(snippet), videos(true, snippet)))).toBe(id);
});

test("video details must still match and belong to the searched candidates", async () => {
  expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fixture(search(), videos(true, matching, "12345678901")))).toBeNull();
  expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fixture(search(), videos(true, { title: "Changed to unrelated video", channelTitle: "Artist" })))).toBeNull();
  expect(await findYouTubeClaimRisk("Example Song", "Artist", "key", fixture(search(), { items: [] }))).toBeNull();
});

test("missing configuration, HTTP failures and malformed data are failures rather than unknown", async () => {
  await expect(findYouTubeClaimRisk("Song", "Artist", "", fixture(search(), videos(true)))).rejects.toThrow();
  for (const fetcher of [
    async () => Response.json({}, { status: 403 }),
    async () => Response.json({}),
    async () => new Response("not JSON"),
    fixture(search(), {}),
    async () => { throw new DOMException("timed out", "TimeoutError"); },
  ]) {
    await expect(findYouTubeClaimRisk("Example Song", "Artist", "key", fetcher)).rejects.toThrow();
  }
});
