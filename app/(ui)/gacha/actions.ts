"use server";

import { and, count, eq, inArray, not, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCheck } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  endgameServer,
  gachaEntries,
  gachaSettings,
  type Note,
} from "@/lib/db/schema";
import { sse } from "@/lib/db/sse-endpoints";
import { getDiscordSession } from "../rubgram/api";
import { getBanners } from "./catalog";

export async function submitGacha(_: string, data: FormData) {
  const session = await getDiscordSession();
  if (!session) return "กรุณาเข้าสู่ระบบ Discord";
  const name = data.get("name");
  const server = endgameServer.enumValues.find(
    (value) => value === data.get("server"),
  );
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 32 ||
    !server
  ) {
    return "กรุณาตรวจสอบชื่อและเซิร์ฟเวอร์";
  }

  const banners = await getBanners();
  const banner = banners.find(({ value }) => value === data.get("banner"));
  const error = await db.transaction(async (tx) => {
    const [settings] = await tx
      .select()
      .from(gachaSettings)
      .where(eq(gachaSettings.id, true))
      .for("update");
    const [existing] = await tx
      .select({ ticket: gachaEntries.ticket })
      .from(gachaEntries)
      .where(
        and(
          eq(gachaEntries.user, session.uid),
          eq(gachaEntries.status, "pending"),
        ),
      );
    if (existing) return;
    if (!settings || settings.locked) return "ยังไม่เปิดรับคิว";
    if (!banners.length) return "โหลดรายการตู้ไม่สำเร็จ กรุณาลองใหม่";
    if (!banner) return "กรุณาเลือกตู้กาชา";
    if (settings.limit >= 0) {
      const [{ total }] = await tx
        .select({ total: count() })
        .from(gachaEntries)
        .where(eq(gachaEntries.status, "pending"));
      if (total >= settings.limit) return "คิวเต็มแล้ว";
    }
    await tx.insert(gachaEntries).values({
      user: session.uid,
      name: name.trim(),
      server,
      bannerId: banner.value,
      bannerLabel: banner.label,
    });
  });
  if (error) return error;
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
  redirect("/gacha");
}

export async function setGachaLimit(limit: number) {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  if (!Number.isInteger(limit) || limit < -1 || limit > 2147483647) {
    throw new Error("Invalid queue limit");
  }
  await db.insert(gachaSettings).values({ limit }).onConflictDoUpdate({
    target: gachaSettings.id,
    set: { limit },
  });
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}

export async function toggleGachaLock() {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  await db
    .insert(gachaSettings)
    .values({ locked: false })
    .onConflictDoUpdate({
      target: gachaSettings.id,
      set: { locked: not(gachaSettings.locked) },
    });
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}

export async function finishGachaEntry(
  ticket: number,
  status: "completed" | "cancelled",
) {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  if (
    !Number.isSafeInteger(ticket) ||
    ticket < 1 ||
    !["completed", "cancelled"].includes(status)
  ) {
    throw new Error("Invalid queue update");
  }
  await db
    .update(gachaEntries)
    .set({ status })
    .where(
      and(eq(gachaEntries.ticket, ticket), eq(gachaEntries.status, "pending")),
    );
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}

export async function randomGachaEntry() {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  const [entry] = await db
    .select({ ticket: gachaEntries.ticket })
    .from(gachaEntries)
    .where(eq(gachaEntries.status, "pending"))
    .orderBy(sql`random()`)
    .limit(1);
  if (entry) redirect(`/gacha/admin/${entry.ticket}`);
}

export async function cancelGachaQueue() {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  await db
    .update(gachaEntries)
    .set({ status: "cancelled" })
    .where(eq(gachaEntries.status, "pending"));
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}

export async function cancelOwnGachaEntry(ticket: number) {
  const session = await getDiscordSession();
  if (!session) throw new Error("Unauthorized");
  await db
    .update(gachaEntries)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(gachaEntries.ticket, ticket),
        eq(gachaEntries.user, session.uid),
        eq(gachaEntries.status, "pending"),
      ),
    );
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
  redirect("/gacha");
}

export async function addGachaNote(id: string, text: string): Promise<Note> {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  if (!text.trim() || text.length > 4000) throw new Error("Invalid note");
  const note = {
    id: crypto.randomUUID(),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  const [updated] = await db
    .update(gachaEntries)
    .set({
      notes: sql`${gachaEntries.notes} || jsonb_build_array(jsonb_build_object('id', ${note.id}::text, 'text', ${note.text}::text, 'createdAt', ${note.createdAt}::text))`,
    })
    .where(eq(gachaEntries.ticket, Number(id)))
    .returning({ ticket: gachaEntries.ticket });
  if (!updated) throw new Error("Ticket not found");
  revalidatePath(`/gacha/admin/${id}`);
  void sse.gacha.pub("update", null);
  return note;
}

export async function deleteGachaNote(id: string, noteId: string) {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  await db
    .update(gachaEntries)
    .set({
      notes: sql`coalesce((select jsonb_agg(note order by position) from jsonb_array_elements(${gachaEntries.notes}) with ordinality as items(note, position) where note->>'id' <> ${noteId}), '[]'::jsonb)`,
    })
    .where(eq(gachaEntries.ticket, Number(id)));
  revalidatePath(`/gacha/admin/${id}`);
  void sse.gacha.pub("update", null);
}

export async function bulkCancelGacha(ids: string[]) {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  const tickets = ids
    .map(Number)
    .filter(
      (ticket) =>
        Number.isInteger(ticket) && ticket > 0 && ticket <= 2147483647,
    );
  if (!tickets.length) return;
  await db
    .update(gachaEntries)
    .set({ status: "cancelled" })
    .where(inArray(gachaEntries.ticket, tickets));
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}

export async function toggleGachaCheck(id: string) {
  if (!(await adminCheck())) throw new Error("Unauthorized");
  const ticket = Number(id);
  try {
    await db
      .update(gachaEntries)
      .set({
        status: sql`case when ${gachaEntries.status} = 'pending' then 'completed' else 'pending' end`,
      })
      .where(
        and(
          eq(gachaEntries.ticket, ticket),
          not(eq(gachaEntries.status, "cancelled")),
        ),
      );
  } catch (error) {
    if (
      error instanceof Error &&
      "cause" in error &&
      (error.cause as { code?: string })?.code === "23505"
    ) {
      throw new Error("บัญชีนี้มีคิวที่รออยู่แล้ว");
    }
    throw error;
  }
  revalidatePath("/gacha");
  revalidatePath("/gacha/admin", "layout");
  void sse.gacha.pub("update", null);
}
