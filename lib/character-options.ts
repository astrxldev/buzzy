import "server-only";

import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { characters } from "@/lib/db/schema";

export function getCharacterOptions(names?: string[]) {
  return db
    .select({ label: characters.name, value: characters.name })
    .from(characters)
    .where(names ? inArray(characters.name, names) : undefined)
    .orderBy(characters.name);
}
