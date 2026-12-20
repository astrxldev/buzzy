import { BadgeDollarSign } from "lucide-react";
import { eq } from "drizzle-orm";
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
import { endgameDiscord, gachaEntries } from "@/lib/db/schema";
import {
  CallButton,
  CopyButton,
  NotesPanel,
} from "../../../rubgram/admin/[id]/client";
import { addGachaNote, deleteGachaNote } from "../../actions";

export default async function GachaSubmissionView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!(await adminCheck()))
    redirect(`/login?next=${encodeURIComponent(`/gacha/admin/${id}`)}`);
  const ticket = Number(id);
  if (
    !/^\d+$/.test(id) ||
    !Number.isInteger(ticket) ||
    ticket < 1 ||
    ticket > 2147483647
  )
    notFound();
  const [result] = await primaryDb
    .select({ entry: gachaEntries, username: endgameDiscord.username })
    .from(gachaEntries)
    .innerJoin(endgameDiscord, eq(endgameDiscord.uid, gachaEntries.user))
    .where(eq(gachaEntries.ticket, ticket));
  if (!result) notFound();
  const { entry, username } = result;
  const server = { as: "Asia", eu: "Europe", us: "America", tw: "TW, HK, MO" }[
    entry.server
  ];
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="flex w-full justify-between gap-2">
        <Card className="w-full rounded-md pb-1">
          <CardHeader>
            <CardTitle>
              {ticket}. {entry.name}
            </CardTitle>
            <CardDescription>
              Server: <b className="text-primary-foreground">{server}</b>
              <br />
              ตัวละคร:{" "}
              <b className="text-primary-foreground">{entry.bannerLabel}</b>
              {entry.rollCount !== null && (
                <>
                  <br />
                  จำนวนโรล:{" "}
                  <b className="text-primary-foreground">{entry.rollCount}</b>
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardFooter className="h-full flex-wrap items-end gap-2 pb-5">
            <CallButton user={entry.user} />
            <CopyButton text={username} />
          </CardFooter>
        </Card>
        <div className="flex w-40 flex-col items-center justify-center rounded-md border bg-card">
          <BadgeDollarSign /> ฟรี
        </div>
      </div>
      <div className="h-full overflow-hidden rounded-md border">
        <NotesPanel
          key={ticket}
          sid={String(ticket)}
          initialNotes={entry.notes}
          addNoteAction={addGachaNote}
          deleteNoteAction={deleteGachaNote}
        />
      </div>
    </div>
  );
}
