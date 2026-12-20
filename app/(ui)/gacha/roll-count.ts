export const MAX_ROLL_COUNT = 2_147_483_647;

export function readRollCount(data: FormData) {
  const value = data.get("rollCount");
  if (value === null || (typeof value === "string" && !value.trim()))
    return null;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim()))
    return undefined;

  const count = Number(value);
  return count >= 1 && count <= MAX_ROLL_COUNT ? count : undefined;
}
