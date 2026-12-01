import { z } from "zod";
import { SoundScreeningUnavailable, providerScreeningError } from "./donation-sound-screening-error";

const videoId = z.string().regex(/^[A-Za-z0-9_-]{11}$/);
const snippet = z.object({ title: z.string(), channelTitle: z.string() });
const searchResponse = z.object({
  items: z.array(z.object({ id: z.object({ videoId }), snippet })),
});
const videosResponse = z.object({
  items: z.array(z.object({
    id: videoId,
    snippet,
    contentDetails: z.object({ licensedContent: z.boolean().optional() }),
  })),
});

function normalize(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function matchesSong(title: string, artist: string, video: z.infer<typeof snippet>) {
  const song = normalize(title);
  const primaryArtist = normalize(artist.split(/,| & /)[0]);
  if (!song || !primaryArtist) return false;
  const videoTitle = normalize(video.title);
  const channelArtist = normalize(video.channelTitle).replace(/\s+(topic|official|vevo)$/, "");
  const artistMatches = channelArtist === primaryArtist ||
    videoTitle.startsWith(`${primaryArtist} `) || videoTitle.endsWith(` ${primaryArtist}`);
  if (!(` ${videoTitle} `).includes(` ${song} `) || !artistMatches)
    return false;
  // Do not infer risk for an original recording from a cover or altered version.
  for (const variant of ["cover", "remix", "karaoke", "slowed", "sped up", "instrumental", "live", "reaction", "tutorial"]) {
    if ((` ${videoTitle} `).includes(` ${variant} `) && !(` ${song} `).includes(` ${variant} `))
      return false;
  }
  return true;
}

/** Partner-claimed uploads are a risk signal, not proof of a future claim or usage rights. */
export async function findYouTubeClaimRisk(
  title: string,
  artist: string,
  apiKey: string | undefined = process.env.COPYRIGHT_YOUTUBE_API_KEY,
  fetcher: (input: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<string | null> {
  if (!apiKey) throw new SoundScreeningUnavailable({ stage: "configuration", reason: "missing_copyright_youtube_api_key" });
  const signal = AbortSignal.timeout(10000);
  const search = new URL("https://www.googleapis.com/youtube/v3/search");
  search.search = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "5", q: `${title} ${artist}`, key: apiKey,
  }).toString();
  const response = await fetcher(search.href, { signal, cache: "no-store" });
  if (!response.ok) throw await providerScreeningError("youtube_search", response, apiKey);
  const results = searchResponse.parse(await response.json());
  const candidates = results.items.filter((item) => matchesSong(title, artist, item.snippet));
  if (!candidates.length) return null;
  const ids = new Set(candidates.map((item) => item.id.videoId));
  const videos = new URL("https://www.googleapis.com/youtube/v3/videos");
  videos.search = new URLSearchParams({
    part: "contentDetails,snippet", id: [...ids].join(","), key: apiKey,
  }).toString();
  const details = await fetcher(videos.href, { signal, cache: "no-store" });
  if (!details.ok) throw await providerScreeningError("youtube_details", details, apiKey);
  const data = videosResponse.parse(await details.json());
  return data.items.find((item) => ids.has(item.id) &&
    matchesSong(title, artist, item.snippet) && item.contentDetails.licensedContent === true)?.id ?? null;
}
