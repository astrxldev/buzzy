import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { adminCheck } from "@/lib/auth";
import { db } from "@/lib/db";
import { gachaEntries } from "@/lib/db/schema";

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

  const [entry] = await db.transaction((tx) =>
    tx
      .select({
        name: gachaEntries.name,
        server: gachaEntries.server,
        bannerLabel: gachaEntries.bannerLabel,
        rollCount: gachaEntries.rollCount,
      })
      .from(gachaEntries)
      .where(eq(gachaEntries.ticket, ticket)),
  );
  if (!entry) notFound();

  const server = { as: "Asia", eu: "Europe", us: "America", tw: "TW, HK, MO" }[
    entry.server
  ];
  return (
    <div className="h-full p-2">
      <Card className="w-full rounded-md pb-1">
        <CardHeader>
          <CardTitle>
            {ticket}. {entry.name}
          </CardTitle>
          <CardDescription>
            เซิร์ฟเวอร์: <b className="text-primary-foreground">{server}</b>
            <br />
            ตู้กาชา:{" "}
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
      </Card>
    </div>
  );
}
