import "server-only";

import { getCharacterOptions } from "@/lib/character-options";

export async function getCharacterSelection(data: FormData) {
  const names = [...new Set(data.getAll("character"))];
  if (!names.length) return "กรุณาเลือกตัวละคร";
  const selected = names.filter(
    (name): name is string => typeof name === "string",
  );
  if (selected.length !== names.length) return "กรุณาเลือกตัวละครจากรายการ";

  const options = await getCharacterOptions(selected);
  if (options.length !== selected.length) return "กรุณาเลือกตัวละครจากรายการ";

  // Keep the existing columns so old tickets remain readable.
  return {
    bannerId: selected.length === 1 ? selected[0]! : JSON.stringify(selected),
    bannerLabel: selected.join(" / "),
  };
}
