"use server";

import { and, count, eq, inArray, lt, not, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionLog } from "@/lib/api";
import { adminCheck } from "@/lib/auth";
import { primaryDb } from "@/lib/db";
import {
  endgameServer,
  endgameSlips,
  type Note,
  repairServices,
  repairSettings,
  repairTickets,
} from "@/lib/db/schema";
import { sse } from "@/lib/db/sse-endpoints";
import { checkSlip } from "@/lib/payment";
import { getDiscordSession } from "../rubgram/api";
import {
  calcRepairPrice,
  MAX_PROBLEM_LENGTH,
  pickServices,
  readGameUid,
  readHours,
  readServiceId,
} from "./pricing";

const MAX_SLIP_BYTES = 10 * 1024 * 1024;

function refresh() {
  revalidatePath("/repair");
  revalidatePath("/repair/admin", "layout");
  void sse.repair.pub("update", null);
}

/** Unpaid tickets past their 20 minute window stop holding a place in the queue. */
export async function expireRepairTickets() {
  await primaryDb
    .update(repairTickets)
    .set({ status: "expired" })
    .where(
      and(
        eq(repairTickets.status, "pending"),
        not(repairTickets.paid),
        lt(repairTickets.expires, new Date()),
      ),
    );
}

export async function getRepairConfig() {
  const [settings] = await primaryDb
    .select()
    .from(repairSettings)
    .where(eq(repairSettings.id, true));
  const services = await primaryDb
    .select({
      id: repairServices.id,
      label: repairServices.label,
      hourlyPrice: repairServices.hourlyPrice,
    })
    .from(repairServices)
    .orderBy(repairServices.order);
  const [{ total }] = await primaryDb
    .select({ total: count() })
    .from(repairTickets)
    .where(eq(repairTickets.status, "pending"));
  const locked = settings?.locked ?? true;
  const limit = settings?.limit ?? -1;
  const free = settings?.free ?? 0;
  return {
    locked,
    limit,
    free,
    services,
    count: total,
    full: limit >= 0 && total >= limit,
    // nothing to sell until the owner has added at least one service
    noServices: services.length === 0,
  };
}

export async function submitRepair(_: string, data: FormData) {
  const session = await getDiscordSession();
  if (!session) return "กรุณาเข้าสู่ระบบ Discord";
  const name = data.get("name");
  const server = endgameServer.enumValues.find((v) => v === data.get("server"));
  const problem = data.get("problem");
  const gameUid = readGameUid(data.get("gameUid"));
  const hours = readHours(data.get("hours"));
  const ids = data.getAll("service").filter((v) => typeof v === "string");
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 32 ||
    !server
  )
    return "กรุณาตรวจสอบชื่อและเซิร์ฟเวอร์";
  if (!gameUid) return "UID ในเกมต้องเป็นตัวเลข 9-10 หลัก";
  if (
    typeof problem !== "string" ||
    !problem.trim() ||
    problem.length > MAX_PROBLEM_LENGTH
  )
    return `กรุณาอธิบายปัญหา (ไม่เกิน ${MAX_PROBLEM_LENGTH} ตัวอักษร)`;
  if (!hours) return "กรุณาระบุจำนวนชั่วโมงเป็นจำนวนเต็ม";

  await expireRepairTickets();
  const error = await primaryDb.transaction(async (tx) => {
    await tx.insert(repairSettings).values({}).onConflictDoNothing();
    const [settings] = await tx
      .select()
      .from(repairSettings)
      .where(eq(repairSettings.id, true))
      .for("update");
    const [existing] = await tx
      .select({ id: repairTickets.id })
      .from(repairTickets)
      .where(
        and(
          eq(repairTickets.user, session.uid),
          eq(repairTickets.status, "pending"),
        ),
      );
    if (existing) return; // already queued, page shows that ticket
    if (settings.locked) return "ยังไม่เปิดรับคิว";
    const catalogue = await tx
      .select({
        id: repairServices.id,
        label: repairServices.label,
        hourlyPrice: repairServices.hourlyPrice,
      })
      .from(repairServices);
    const services = pickServices(catalogue, ids);
    if (!services) return "บริการไม่ถูกต้อง";
    if (settings.limit >= 0) {
      const [{ total }] = await tx
        .select({ total: count() })
        .from(repairTickets)
        .where(eq(repairTickets.status, "pending"));
      if (total >= settings.limit) return "คิวเต็มแล้ว";
    }
    const free = settings.free > 0;
    if (free)
      await tx
        .update(repairSettings)
        .set({ free: sql`${repairSettings.free} - 1` })
        .where(eq(repairSettings.id, true));
    await tx.insert(repairTickets).values({
      user: session.uid,
      name: name.trim(),
      server,
      gameUid,
      problem: problem.trim(),
      services,
      hours,
      price: calcRepairPrice(services, hours, free),
    });
  });
  if (error) return error;
  refresh();
  redirect("/repair");
}

export async function submitRepairPayment(_: string, data: FormData) {
  const session = await getDiscordSession();
  if (!session) return "กรุณาเข้าสู่ระบบ Discord";
  const slip = data.get("slip");
  if (!(slip instanceof File) || !slip.size) return "กรุณาอัพโหลดสลิป";
  if (!slip.type.startsWith("image/") || slip.size > MAX_SLIP_BYTES)
    return "ไฟล์สลิปต้องเป็นรูปภาพขนาดไม่เกิน 10MB";

  await expireRepairTickets();
  const [ticket] = await primaryDb
    .select()
    .from(repairTickets)
    .where(
      and(
        eq(repairTickets.user, session.uid),
        eq(repairTickets.status, "pending"),
      ),
    );
  if (!ticket) return "คิวหมดเวลาหรือถูกยกเลิกแล้ว กรุณาลงคิวใหม่";
  if (ticket.paid) return "คิวนี้ชำระเงินแล้ว";

  const buffer = Buffer.from(await slip.arrayBuffer());
  const processed = await checkSlip(buffer, slip.type, ticket.price);
  if (!processed.success) return `${processed.code}: ${processed.message}`;

  const error = await primaryDb
    .transaction(async (tx) => {
      const [saved] = await tx
        .insert(endgameSlips)
        .values({
          slip: buffer,
          ref: processed.data.transRef,
          amount: processed.data.amount?.toString(),
          data: processed,
        })
        .onConflictDoNothing()
        .returning({ id: endgameSlips.id });
      if (!saved) return "สลิปนี้ถูกใช้ไปแล้ว";
      const [paid] = await tx
        .update(repairTickets)
        .set({ slip: saved.id })
        .where(
          and(
            eq(repairTickets.id, ticket.id),
            eq(repairTickets.status, "pending"),
          ),
        )
        .returning({ id: repairTickets.id });
      if (!paid) throw new Error("ticket-gone");
    })
    .catch((e) => {
      if (e instanceof Error && e.message === "ticket-gone")
        return "คิวหมดเวลาหรือถูกยกเลิกแล้ว กรุณาลงคิวใหม่";
      throw e;
    });
  if (error) return error;
  refresh();
  redirect("/repair");
}

export async function cancelOwnRepair(id: string) {
  const session = await getDiscordSession();
  if (!session) throw new Error("Unauthorized");
  await primaryDb
    .update(repairTickets)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(repairTickets.id, id),
        eq(repairTickets.user, session.uid),
        eq(repairTickets.status, "pending"),
      ),
    );
  refresh();
  redirect("/repair");
}

// ---- admin ----

async function requireAdmin() {
  if (!(await adminCheck())) throw new Error("Unauthorized");
}

export async function setRepairLimit(limit: number) {
  await requireAdmin();
  if (!Number.isInteger(limit) || limit < -1 || limit > 2147483647)
    throw new Error("Invalid queue limit");
  await primaryDb
    .insert(repairSettings)
    .values({ limit })
    .onConflictDoUpdate({ target: repairSettings.id, set: { limit } });
  refresh();
  await actionLog(
    `Set repair queue limit to ${limit < 0 ? "unlimited" : limit}`,
  );
}

export async function setRepairFree(free: number) {
  await requireAdmin();
  if (!Number.isInteger(free) || free < 0 || free > 2147483647)
    throw new Error("Invalid free ticket amount");
  await primaryDb
    .insert(repairSettings)
    .values({ free })
    .onConflictDoUpdate({ target: repairSettings.id, set: { free } });
  refresh();
  await actionLog(`Set repair free tickets to ${free}`);
}

export async function toggleRepairLock() {
  await requireAdmin();
  await primaryDb
    .insert(repairSettings)
    .values({ locked: false })
    .onConflictDoUpdate({
      target: repairSettings.id,
      set: { locked: not(repairSettings.locked) },
    });
  refresh();
  await actionLog("Toggled repair queue lock");
}

export async function randomRepairTicket() {
  await requireAdmin();
  const [row] = await primaryDb
    .select({ id: repairTickets.id })
    .from(repairTickets)
    .where(and(eq(repairTickets.status, "pending"), repairTickets.paid))
    .orderBy(sql`random()`)
    .limit(1);
  if (row) redirect(`/repair/admin/${row.id}`);
}

export async function cancelRepairQueue() {
  await requireAdmin();
  await primaryDb
    .update(repairTickets)
    .set({ status: "cancelled" })
    .where(eq(repairTickets.status, "pending"));
  refresh();
  await actionLog("Cancelled all pending repair tickets");
}

export async function bulkCancelRepair(ids: string[]) {
  await requireAdmin();
  if (!ids.length) return;
  await primaryDb
    .update(repairTickets)
    .set({ status: "cancelled" })
    .where(inArray(repairTickets.id, ids));
  refresh();
  await actionLog(`Cancelled ${ids.length} repair tickets`);
}

export async function toggleRepairDone(id: string) {
  await requireAdmin();
  await primaryDb
    .update(repairTickets)
    .set({
      status: sql`case when ${repairTickets.status} = 'pending' then 'done' else 'pending' end`,
    })
    .where(
      and(
        eq(repairTickets.id, id),
        inArray(repairTickets.status, ["pending", "done"]),
      ),
    );
  refresh();
}

export async function addRepairNote(id: string, text: string): Promise<Note> {
  await requireAdmin();
  if (!text.trim() || text.length > 4000) throw new Error("Invalid note");
  const note = {
    id: crypto.randomUUID(),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  const [updated] = await primaryDb
    .update(repairTickets)
    .set({
      notes: sql`${repairTickets.notes} || jsonb_build_array(jsonb_build_object('id', ${note.id}::text, 'text', ${note.text}::text, 'createdAt', ${note.createdAt}::text))`,
    })
    .where(eq(repairTickets.id, id))
    .returning({ id: repairTickets.id });
  if (!updated) throw new Error("Ticket not found");
  revalidatePath(`/repair/admin/${id}`);
  return note;
}

export async function deleteRepairNote(id: string, noteId: string) {
  await requireAdmin();
  await primaryDb
    .update(repairTickets)
    .set({
      notes: sql`coalesce((select jsonb_agg(note order by position) from jsonb_array_elements(${repairTickets.notes}) with ordinality as items(note, position) where note->>'id' <> ${noteId}), '[]'::jsonb)`,
    })
    .where(eq(repairTickets.id, id));
  revalidatePath(`/repair/admin/${id}`);
}

// ---- services catalogue (admin) ----

export async function saveRepairService(data: FormData) {
  await requireAdmin();
  const id = readServiceId(data.get("id"));
  const label = data.get("label");
  const price = Number(data.get("hourlyPrice"));
  if (!id) throw new Error("รหัสบริการใช้ได้เฉพาะ a-z 0-9 และ - (ไม่เกิน 32 ตัว)");
  if (typeof label !== "string" || !label.trim() || label.length > 80)
    throw new Error("กรุณาระบุชื่อบริการ");
  if (!Number.isInteger(price) || price < 0 || price > 1_000_000)
    throw new Error("ราคาต่อชั่วโมงต้องเป็นจำนวนเต็มบาท");
  await primaryDb
    .insert(repairServices)
    .values({ id, label: label.trim(), hourlyPrice: price })
    .onConflictDoUpdate({
      target: repairServices.id,
      set: { label: label.trim(), hourlyPrice: price },
    });
  refresh();
  revalidatePath("/repair/admin/services");
  await actionLog(`Saved repair service ${id}`);
}

export async function deleteRepairService(id: string) {
  await requireAdmin();
  await primaryDb.delete(repairServices).where(eq(repairServices.id, id));
  refresh();
  revalidatePath("/repair/admin/services");
  await actionLog(`Deleted repair service ${id}`);
}
