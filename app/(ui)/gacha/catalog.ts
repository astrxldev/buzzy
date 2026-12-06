import "server-only";
import { z } from "zod";

const catalogSchema = z.object({
  _banners: z
    .array(
      z.object({
        V: z.string(),
        P: z.array(
          z.object({
            _id: z.number().int(),
            A: z.array(z.object({ N: z.string() })),
          }),
        ),
      }),
    )
    .min(1),
  _index: z.record(z.string(), z.string()),
});

export async function getBanners() {
  try {
    const response = await fetch(
      "https://json.alioth.wiki/data/gi/banner.json",
      {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error(`Alioth returned ${response.status}`);
    const catalog = catalogSchema.parse(await response.json());
    const names = new Map<string, string>();
    for (const [label, id] of Object.entries(catalog._index)) {
      if (/^[\x20-\x7e]+$/.test(label)) names.set(id, label);
    }
    return catalog._banners.flatMap(({ V, P }) =>
      P.flatMap(({ _id, A }) => {
        if (_id === 4)
          return [{ value: `${V}:4`, label: `${V} · Chronicled Wish` }];
        return A.map(({ N }) => ({
          value: `${V}:${_id}:${N}`,
          label: `${V} · Phase ${_id} · ${names.get(N) ?? N}`,
        }));
      }),
    );
  } catch (error) {
    console.error("Failed to load Alioth banners", error);
    return [];
  }
}

export async function getBannerSelection(data: FormData) {
  const selectedIds = [...new Set(data.getAll("banner"))];
  if (!selectedIds.length) return "กรุณาเลือกตู้กาชา";

  const catalog = await getBanners();
  if (!catalog.length) return "โหลดรายการตู้ไม่สำเร็จ กรุณาลองใหม่";

  const labels = new Map(catalog.map(({ value, label }) => [value, label]));
  const selectedLabels: string[] = [];
  const ids: string[] = [];
  for (const id of selectedIds) {
    const label = typeof id === "string" ? labels.get(id) : undefined;
    if (typeof id !== "string" || !label) return "กรุณาเลือกตู้กาชาจากรายการ";
    ids.push(id);
    selectedLabels.push(label);
  }

  return {
    bannerId: ids.length === 1 ? ids[0]! : JSON.stringify(ids),
    bannerLabel: selectedLabels.join(" / "),
  };
}
