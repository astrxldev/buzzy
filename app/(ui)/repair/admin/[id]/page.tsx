import { eq } from "drizzle-orm";
import { BadgeDollarSign, Clock, ExternalLink } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { adminCheck } from "@/lib/auth";
import { primaryDb } from "@/lib/db";
import { endgameDiscord, repairTickets } from "@/lib/db/schema";
import {
  CallButton,
  CopyButton,
  NotesPanel,
} from "../../../rubgram/admin/[id]/client";
import { addRepairNote, deleteRepairNote } from "../../actions";

const statusLabel = {
  pending: "รอคิว",
  done: "เสร็จแล้ว",
  cancelled: "ยกเลิกแล้ว",
  expired: "หมดเวลาชำระ",
} as const;

export default async function RepairTicketView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!(await adminCheck()))
    redirect(`/login?next=${encodeURIComponent(`/repair/admin/${id}`)}`);
  const [result] = await primaryDb
    .select({ t: repairTickets, username: endgameDiscord.username })
    .from(repairTickets)
    .innerJoin(endgameDiscord, eq(endgameDiscord.uid, repairTickets.user))
    .where(eq(repairTickets.id, id));
  if (!result) notFound();
  const { t, username } = result;
  const server = { as: "Asia", eu: "Europe", us: "America", tw: "TW, HK, MO" }[
    t.server
  ];
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="flex w-full justify-between gap-2">
        <Card className="w-full rounded-md pb-1">
          <CardHeader>
            <CardTitle>
              {t.ticket}. {t.name}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {statusLabel[t.status]}
              </span>
            </CardTitle>
            <CardDescription className="grid gap-1">
              <span>
                Server: <b className="text-primary-foreground">{server}</b> ·
                UID: <b className="text-primary-foreground">{t.gameUid}</b>
              </span>
              <span>
                บริการ:{" "}
                <b className="text-primary-foreground">
                  {t.services
                    .map((s) => `${s.label} (${s.hourlyPrice}/ชม.)`)
                    .join(", ")}
                </b>{" "}
                × {t.hours} ชม.
              </span>
              <span className="whitespace-pre-wrap break-words text-foreground">
                ปัญหา: {t.problem}
              </span>
            </CardDescription>
          </CardHeader>
          <CardFooter className="h-full flex-wrap items-end gap-2 pb-5">
            <CallButton user={t.user} />
            <CopyButton text={username} />
          </CardFooter>
        </Card>
        {t.slip ? (
          <a
            href={`/api/slip/${t.slip}`}
            target="_blank"
            rel="noreferrer"
            className="flex w-40 flex-col items-center justify-center gap-1 rounded-md border bg-card text-center"
          >
            <ExternalLink /> เปิดสลิป ({t.price} ฿)
          </a>
        ) : t.astralIntentId ? (
          <div className="rounded-md border bg-card p-3">
            ชำระผ่าน Astral Pay
          </div>
        ) : t.price <= 0 ? (
          <div className="flex w-40 flex-col items-center justify-center rounded-md border bg-card">
            <BadgeDollarSign /> ฟรี
          </div>
        ) : (
          <div className="flex w-40 flex-col items-center justify-center rounded-md border bg-card text-center">
            <Clock /> รอชำระ {t.price} ฿
          </div>
        )}
      </div>
      <div className="h-full overflow-hidden rounded-md border">
        <NotesPanel
          key={t.id}
          sid={t.id}
          initialNotes={t.notes}
          addNoteAction={addRepairNote}
          deleteNoteAction={deleteRepairNote}
        />
      </div>
    </div>
  );
}
