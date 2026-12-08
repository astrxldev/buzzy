import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const database = postgres(databaseUrl);
try {
  await database.file(new URL("./move-gacha-schema.sql", import.meta.url).pathname);
} finally {
  await database.end();
}
