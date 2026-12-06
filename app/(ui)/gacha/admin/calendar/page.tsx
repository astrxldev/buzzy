import { endOfMonth, startOfMonth } from "date-fns";
import { between, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminCheck } from "@/lib/auth";
import { db } from "@/lib/db";
import { endgameDiscord, gachaEntries } from "@/lib/db/schema";
import { CalendarClient } from "../../../rubgram/admin/calendar/client";

export const metadata = { title: "ปฏิทินคิวกาชา" };

export default async function GachaCalendar({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  if (!(await adminCheck()))
    redirect("/login?next=%2Fgacha%2Fadmin%2Fcalendar");
  const { month } = await searchParams;
  const date = month ? new Date(`${month}-01T00:00:00`) : new Date();
  if (!Number.isFinite(date.getTime())) redirect("/gacha/admin/calendar");
  const entries = await db
    .select({ entry: gachaEntries, user: { display: endgameDiscord.display } })
    .from(gachaEntries)
    .innerJoin(endgameDiscord, eq(gachaEntries.user, endgameDiscord.uid))
    .where(
      between(gachaEntries.createdAt, startOfMonth(date), endOfMonth(date)),
    )
    .orderBy(gachaEntries.createdAt, gachaEntries.ticket);
  return (
    <CalendarClient
      basePath="/gacha/admin"
      showPayments={false}
      total={0}
      year={date.getFullYear()}
      month={date.getMonth()}
      rows={entries.map(({ entry, user }) => ({
        id: String(entry.ticket),
        name: entry.name,
        queue: entry.ticket,
        checked: entry.status === "completed",
        server: entry.server,
        expires: null,
        price: 0,
        service: [entry.bannerLabel],
        slip: null,
        paid: true,
        deleted: entry.status === "cancelled",
        submit_day: entry.createdAt,
        user,
      }))}
    />
  );
}
