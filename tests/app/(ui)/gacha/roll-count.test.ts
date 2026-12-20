import { expect, test } from "bun:test";
import { MAX_ROLL_COUNT, readRollCount } from "@/app/(ui)/gacha/roll-count";

const form = (value?: string) => {
  const data = new FormData();
  if (value !== undefined) data.set("rollCount", value);
  return data;
};

test("missing or blank roll count is optional", () => {
  expect(readRollCount(form())).toBeNull();
  expect(readRollCount(form("   "))).toBeNull();
});
test("valid roll counts are parsed", () => {
  expect(readRollCount(form("1"))).toBe(1);
  expect(readRollCount(form(" 90 "))).toBe(90);
  expect(readRollCount(form(String(MAX_ROLL_COUNT)))).toBe(MAX_ROLL_COUNT);
});
test("invalid roll counts are rejected", () => {
  for (const v of ["0", "-1", "1.5", "abc", "1e3", String(MAX_ROLL_COUNT + 1)])
    expect(readRollCount(form(v))).toBeUndefined();
});
