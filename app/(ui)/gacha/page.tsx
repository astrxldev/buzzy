import { and, count, desc, eq, lte, sql } from "drizzle-orm";
import banner from "#/logos/gacha.webp";
import { Blocker } from "@/components/blocker";
import { BookAlert, List, Plus, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { QueueFormLayout } from "@/components/queue-form-layout";
import { QueueCardHeader } from "@/components/queue-card-header";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { primaryDb } from "@/lib/db";
import { gachaEntries, gachaSettings } from "@/lib/db/schema";
import { LiveButton } from "../artifact/live";
import { getDiscordSession, loginGachaDiscord } from "../rubgram/api";
import { Watcher } from "../rubgram/admin/client";
import { SubmissionListModal, WelcomeScreening } from "../rubgram/client";
import { RulesDialog } from "../rubgram/rules";
import { cancelOwnGachaEntry } from "./actions";
import { getCharacterOptions } from "@/lib/character-options";
import { GachaForm } from "./form";

export const metadata = { title: "รับเปิดกาชา" };

export default async function GachaPage({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string }>;
}) {
  const { ticket } = await searchParams;
  const session = await getDiscordSession();
  const [pendingEntry, history, settings, pendingCount, position] = await primaryDb.transaction(
    async (tx) => {
      const [entry] = session
        ? await tx
            .select()
            .from(gachaEntries)
            .where(
              and(
                eq(gachaEntries.user, session.uid),
                eq(gachaEntries.status, "pending"),
              ),
            )
        : [];
      const recent = session
        ? await tx
            .select({
              ticket: gachaEntries.ticket,
              name: gachaEntries.name,
              server: gachaEntries.server,
              bannerLabel: gachaEntries.bannerLabel,
              status: gachaEntries.status,
            })
            .from(gachaEntries)
            .where(eq(gachaEntries.user, session.uid))
            .orderBy(desc(gachaEntries.ticket))
            .limit(20)
        : [];
      const [settings] = await tx
        .select()
        .from(gachaSettings)
        .where(eq(gachaSettings.id, true));
      const [{ total, position }] = await tx
        .select({
          total: count(),
          position: entry
            ? sql`count(*) filter (where ${lte(gachaEntries.ticket, entry.ticket)})`.mapWith(
                Number,
              )
            : sql<number>`0`,
        })
        .from(gachaEntries)
        .where(eq(gachaEntries.status, "pending"));
      return [entry, recent, settings, total, position] as const;
    },
  );

  const entry =
    history.find((item) => String(item.ticket) === ticket) ?? pendingEntry;
  const locked = settings?.locked ?? true;
  const limit = settings?.limit ?? -1;
  const full = limit >= 0 && pendingCount >= limit;
  const canSubmit = !entry && !locked && !full && !!session;
  const characterOptions = canSubmit ? await getCharacterOptions() : [];

  const historyButton = session ? (
    <SubmissionListModal entries={history}>
      <Button type="button" variant="outline" size="sm">
        <List /> รายการคิว
      </Button>
    </SubmissionListModal>
  ) : null;
  const rules = (
    <p>หากลงคิวแล้ววันตู้มาเปิดก่อนที่แอดจะเข้าไปเปิดให้ รอบหน้าที่มาลงจะไม่รับเปิดไอดีนี้อีก</p>
  );
  return (
    <QueueFormLayout after={<Watcher queue="gacha" />}>
      <Card className="w-full max-w-md">
        {entry ? (
          <Blocker>
            <div className="flex w-full flex-col items-center gap-1 px-4 text-center">
              <span className="text-3xl font-bold">คิวของคุณคือหมายเลข</span>
              <span className="text-5xl font-bold">
                {entry.status === "pending" && position > 0
                  ? position
                  : entry.ticket}
              </span>
              <span className="max-h-20 overflow-y-auto text-muted-foreground">
                {entry.bannerLabel}
              </span>
              {entry.status !== "pending" && (
                <span>
                  {entry.status === "completed" ? "เสร็จแล้ว" : "ยกเลิกแล้ว"}
                </span>
              )}
            </div>
            <div className="absolute right-0 bottom-0 m-2 flex gap-2">
              {historyButton}
              {entry.status === "pending" ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="destructive" size="sm">
                      <X /> ยกเลิก
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>แน่ใจหรอ</AlertDialogTitle>
                      <AlertDialogDescription>
                        ต้องการยกเลิกการลงคิวของคุณหรือไม่
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>ไม่ยกเลิก</AlertDialogCancel>
                      <form
                        action={cancelOwnGachaEntry.bind(null, entry.ticket)}
                      >
                        <Button type="submit" variant="destructive">
                          ยกเลิกคิว
                        </Button>
                      </form>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link href="/gacha">
                    <Plus /> {pendingEntry ? "กลับไปที่คิว" : "ลงคิวเพิ่ม"}
                  </Link>
                </Button>
              )}
            </div>
          </Blocker>
        ) : locked || full ? (
          <Blocker>
            <span className="text-3xl font-bold">
              {locked ? "ยังไม่เปิดรับคิว" : "คิวเต็มแล้ว"}
            </span>
            {historyButton && (
              <div className="absolute right-0 bottom-0 m-2">
                {historyButton}
              </div>
            )}
          </Blocker>
        ) : (
          <WelcomeScreening
            session={session ? { display: session.display } : undefined}
            rules={rules}
            loginAction={loginGachaDiscord}
            history={historyButton}
          />
        )}
        <QueueCardHeader logo={banner} title="รับเปิดกาชา" />
        <GachaForm
          display={session?.display ?? ""}
          characterOptions={characterOptions}
          canSubmit={canSubmit}
          count={pendingCount}
          limit={limit}
          footerActions={
            <>
              <RulesDialog rules={rules}>
                <Button
                  type="button"
                  variant="destructive"
                  aria-label="อ่านกฎการลงคิว"
                >
                  <BookAlert />
                </Button>
              </RulesDialog>
              <Suspense>
                <LiveButton />
              </Suspense>
            </>
          }
        />
      </Card>
    </QueueFormLayout>
  );
}
