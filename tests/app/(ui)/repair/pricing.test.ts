import { describe, expect, test } from "bun:test";
import {
  calcRepairPrice,
  MAX_REPAIR_HOURS,
  pickServices,
  readGameUid,
  readHours,
  readServiceId,
} from "@/app/(ui)/repair/pricing";

// Example data for tests only. The real catalogue is entered by the admin.
const catalogue = [
  { id: "a", label: "Test A", hourlyPrice: 10 },
  { id: "b", label: "Test B", hourlyPrice: 25 },
];

describe("calcRepairPrice", () => {
  test("sums hourly prices times hours", () => {
    expect(calcRepairPrice(catalogue, 3)).toBe(105);
    expect(calcRepairPrice([catalogue[0]], 1)).toBe(10);
  });
  test("free tickets cost nothing", () =>
    expect(calcRepairPrice(catalogue, 5, true)).toBe(0));
  test("no services costs nothing", () =>
    expect(calcRepairPrice([], 4)).toBe(0));
});

describe("pickServices", () => {
  test("resolves known ids and drops duplicates", () =>
    expect(pickServices(catalogue, ["b", "b", "a"])?.map((s) => s.id)).toEqual([
      "b",
      "a",
    ]));
  test("rejects unknown ids", () =>
    expect(pickServices(catalogue, ["a", "zzz"])).toBeUndefined());
  test("rejects an empty selection", () =>
    expect(pickServices(catalogue, [])).toBeUndefined());
});

describe("readHours", () => {
  test("accepts 1 to the maximum", () => {
    expect(readHours("1")).toBe(1);
    expect(readHours(String(MAX_REPAIR_HOURS))).toBe(MAX_REPAIR_HOURS);
  });
  for (const bad of [
    "0",
    "-1",
    "1.5",
    "abc",
    "",
    "999",
    `${MAX_REPAIR_HOURS + 1}`,
  ])
    test(`rejects ${JSON.stringify(bad)}`, () =>
      expect(readHours(bad)).toBeUndefined());
  test("rejects missing", () => expect(readHours(null)).toBeUndefined());
});

describe("readGameUid", () => {
  test("accepts 9 or 10 digits and trims", () => {
    expect(readGameUid(" 800000001 ")).toBe("800000001");
    expect(readGameUid("1800000001")).toBe("1800000001");
  });
  for (const bad of ["12345678", "12345678901", "80000000a", "", "8 0000001"])
    test(`rejects ${JSON.stringify(bad)}`, () =>
      expect(readGameUid(bad)).toBeUndefined());
});

describe("readServiceId", () => {
  test("accepts slugs", () =>
    expect(readServiceId("farm-hours")).toBe("farm-hours"));
  for (const bad of ["", "Upper", "has space", "-lead", "x".repeat(33)])
    test(`rejects ${JSON.stringify(bad)}`, () =>
      expect(readServiceId(bad)).toBeUndefined());
});
