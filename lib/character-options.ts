import "server-only";

import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { characters } from "@/lib/db/schema";

export function getCharacterOptions(names?: string[]) {
  return db
    .select({
      name: characters.name,
      image: characters.image,
      stars: characters.stars,
    })
    .from(characters)
    .where(names ? inArray(characters.name, names) : undefined)
    .orderBy(characters.name);
}
