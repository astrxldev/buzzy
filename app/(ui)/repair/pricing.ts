import type { RepairServiceSnapshot } from "@/lib/db/schema";

export const MAX_REPAIR_HOURS = 24;
export const MAX_PROBLEM_LENGTH = 1000;
export const REPAIR_PAY_MINUTES = 20;

export type RepairCatalogue = RepairServiceSnapshot[];

/** Parses an hour count. Whole number from 1 to MAX_REPAIR_HOURS, else undefined. */
export function readHours(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{1,3}$/.test(value.trim()))
    return undefined;
  const hours = Number(value);
  return hours >= 1 && hours <= MAX_REPAIR_HOURS ? hours : undefined;
}

/** In-game UID: 9 to 10 digits. */
export function readGameUid(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return undefined;
  const uid = value.trim();
  return /^\d{9,10}$/.test(uid) ? uid : undefined;
}

/** Resolves selected ids against the catalogue. Returns undefined if any id is unknown or none are chosen. */
export function pickServices(
  catalogue: RepairCatalogue,
  ids: string[],
): RepairCatalogue | undefined {
  const unique = [...new Set(ids)];
  if (!unique.length) return undefined;
  const picked = unique.map((id) => catalogue.find((s) => s.id === id));
  if (picked.some((s) => !s)) return undefined;
  return picked as RepairCatalogue;
}

/** Total in baht: sum of hourly prices x hours. Free tickets cost nothing. */
export function calcRepairPrice(
  services: RepairCatalogue,
  hours: number,
  free = false,
) {
  if (free) return 0;
  return services.reduce((sum, s) => sum + s.hourlyPrice, 0) * hours;
}

export function readTicketId(id: string) {
  if (!/^\d{1,10}$/.test(id)) return undefined;
  const ticket = Number(id);
  return ticket >= 1 && ticket <= 2147483647 ? ticket : undefined;
}

/** Service ids: lowercase letters, digits, dashes. */
export function readServiceId(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return undefined;
  const id = value.trim();
  return /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) ? id : undefined;
}
