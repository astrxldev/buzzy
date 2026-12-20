import { and, count, desc, eq, lte, sql } from "drizzle-orm";
import banner from "#/logos/gacha.webp";
import { PublicService, QueueAvailability, ServiceInfo } from "@/components/public-service";
import { BookAlert, List, Plus, X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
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
import { primaryDb } from "@/lib/db";
import { gachaEntries, gachaSettings } from "@/lib/db/schema";
import { LiveButton } from "../artifact/live";
import { getDiscordSession, loginGachaDiscord } from "../rubgram/api";
import { Watcher } from "../rubgram/admin/client";
import {
  DiscordLoginGate,
  SubmissionListModal,
  WelcomeScreening,
} from "../rubgram/client";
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
  const closed = !entry && (locked || full);
  const queueNumber =
    entry && entry.status === "pending" && position > 0
      ? position
      : entry?.ticket;
  return (
    <QueueAvailability closed={closed} full={full && !locked}>
      <DiscordLoginGate
        authenticated={!!session}
        bypass={closed}
        loginAction={loginGachaDiscord}
        event="gacha_discord_login_initiated"
        title="เข้าสู่ระบบเพื่อลงคิวรับเปิดกาชา"
      >
        <PublicService
          title="รับเปิดกาชา"
          description="ลงคิวฟรีให้บัซเปิดกาชาเกนชินแทนในไลฟ์สตรีม เลือกตัวละครที่อยากได้แล้วรอเรียกผ่าน Discord"
          logo={banner}
          aside={
            <>
              <ServiceInfo title="สถานะบริการ">
                <p className="text-lg font-semibold text-foreground">
                  {entry
                    ? entry.status === "pending"
                      ? "อยู่ในคิวแล้ว"
                      : "คิวนี้จบแล้ว"
                    : locked
                      ? "ยังไม่เปิดรับคิว"
                      : full
                        ? "คิวเต็มแล้ว"
                        : "เปิดรับคิว"}
                </p>
                <p>
                  ขณะนี้มี {pendingCount} คิว /{" "}
                  {limit < 0 ? "ไม่จำกัด" : `${limit} คิว`}
                </p>
              </ServiceInfo>
              <ServiceInfo title="ก่อนใช้บริการ">
                {rules}
                <RulesDialog rules={rules}>
                  <Button type="button" variant="outline">
                    <BookAlert /> อ่านกฎทั้งหมด
                  </Button>
                </RulesDialog>
                <Suspense>
                  <LiveButton />
                </Suspense>
              </ServiceInfo>
            </>
          }
        >
          <div className="flex w-full min-w-0 flex-col gap-6">
            {entry ? (
              <div
                aria-live="polite"
                className="flex flex-col items-start gap-4"
              >
                <div className="flex flex-col items-center gap-1">
                  <span className="text-3xl font-bold">คิวของคุณคือหมายเลข</span>
                  <span className="text-5xl font-bold">{queueNumber}</span>
                  <span className="max-h-20 overflow-y-auto text-muted-foreground">
                    {entry.bannerLabel}
                  </span>
                  {entry.status !== "pending" && (
                    <span>
                      {entry.status === "completed" ? "เสร็จแล้ว" : "ยกเลิกแล้ว"}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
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
                            action={cancelOwnGachaEntry.bind(
                              null,
                              entry.ticket,
                            )}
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
              </div>
            ) : (
              <>
                <h2 className="text-lg font-semibold">ข้อมูลลงคิว</h2>
                <WelcomeScreening
                  session={session ? { display: session.display } : undefined}
                  rules={rules}
                  loginAction={loginGachaDiscord}
                  history={historyButton}
                  bypass={closed}
                >
                  <GachaForm
                    display={session?.display ?? ""}
                    characterOptions={characterOptions}
                    canSubmit={canSubmit}
                    count={pendingCount}
                    limit={limit}
                  />
                </WelcomeScreening>
              </>
            )}
          </div>
          <span className="m-1 rounded-sm border p-1 text-xs">
            หากติดปัญหา โปรดแจ้งผ่านทาง
            <a
              href="https://discord.gg/HQwDXNhxuK"
              className="text-green-200 underline"
            >
              ช่องดิสคอร์ด
            </a>
          </span>
          <Watcher queue="gacha" />
        </PublicService>
      </DiscordLoginGate>
    </QueueAvailability>
  );
}
