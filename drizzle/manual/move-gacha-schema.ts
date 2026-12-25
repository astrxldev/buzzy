import { SQL } from "bun";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const database = new SQL(databaseUrl);
try {
  const migration = await Bun.file(
    new URL("./move-gacha-schema.sql", import.meta.url),
  ).text();
  await database.unsafe(migration);
} finally {
  await database.close();
}
