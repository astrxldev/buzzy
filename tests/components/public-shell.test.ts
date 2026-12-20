import { expect, test } from "bun:test";
import { isPublicShellRoute } from "@/components/public-shell";

for (const path of [
  "/",
  "/artifact",
  "/rubgram",
  "/gacha",
  "/repair",
  "/tl",
  "/tl/abyss",
  "/donate",
  "/donate/top",
  "/donate/slip/upload-key",
  "/donate/slip/complete",
]) {
  test(`public layout includes ${path}`, () =>
    expect(isPublicShellRoute(path)).toBe(true));
}
for (const path of [
  "/admin",
  "/artifact/admin",
  "/artifact/admin/123",
  "/rubgram/admin/calendar",
  "/rubgram/callback",
  "/gacha/admin",
  "/gacha/admin/12",
  "/repair/admin",
  "/repair/admin/services",
  "/donate/admin",
  "/donate/admin/moderator",
  "/widget/donate",
  "/tl/abyss/6",
  "/guide",
  "/login",
  "/donate/slip/key/nested",
]) {
  test(`public layout excludes ${path}`, () =>
    expect(isPublicShellRoute(path)).toBe(false));
}
