import { and, eq, gt, lt, not, or, sql } from "drizzle-orm";
import {
  AlertCircle,
  BookAlert,
  CircleDollarSign,
  List,
  SendHorizonal,
} from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import banner from "#/logos/rubgram.webp";
import { Conditional } from "@/components/conditional";
import {
  PublicService,
  QueueAvailability,
  ServiceInfo,
} from "@/components/public-service";
import { QueueSubmitButton } from "@/components/queue-submit-button";
import { SimpleTooltip } from "@/components/tooltip";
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
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { db, primaryDb } from "@/lib/db";
import { endgameSubmissions } from "@/lib/db/schema";
import {
  MobileQueueActions,
  MobileQueueInfo,
} from "@/components/mobile-queue-info";
import { LiveButton } from "../artifact/live";
import { Watcher } from "./admin/client";
import { getDiscordSession, getEndgameConfig, getUserSubmissions } from "./api";
import {
  CancelButton,
  ClearCookie,
  DiscordLoginGate,
  PriceEstimation,
  ServiceSelector,
  SubmissionListModal,
  SubmitAnotherButton,
  WelcomeScreening,
} from "./client";
import { EndgameFormWrapper } from "./form";
import { PromptPayAgreement } from "@/components/promptpay-agreement";
import { RulesDialog } from "./rules";

export const metadata: Metadata = {
  title: "รับกรรมแทนทางบ้าน",
  description: "รับเล่นคอนเทนต์เอนเกมเกนชินแทนคนดู",
};

export default async function EndgamePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const isNew = sp.new === "";

  const cookie = await cookies();
  const sid = cookie.get("rsid");
  const promiseCfg = getEndgameConfig();
  const session = await getDiscordSession();

  const [[q], userSubs, { count, ...config }] = await Promise.all([
    !isNew && sid?.value
      ? primaryDb
          .select({
            // Using endgame.submissions.queue here because
            // ${endgameSubmissions.queue} does not work
            queue: sql<number>`
            ${endgameSubmissions.queue} - (
              select count(*)
              from ${endgameSubmissions} e2
              where e2.checked = true
                and e2.queue < endgame.submissions.queue
            )
          `,
            id: endgameSubmissions.id,
            paid: endgameSubmissions.paid,
            price: endgameSubmissions.price,
            expires: endgameSubmissions.expires,
          })
          .from(endgameSubmissions)
          .where(
            and(
              or(
                and(
                  eq(endgameSubmissions.user, session?.uid ?? ""),
                  eq(endgameSubmissions.id, sid.value),
                ),
                and(
                  eq(endgameSubmissions.user, session?.uid || "placeholder"),
                  gt(endgameSubmissions.expires, new Date()),
                ),
              ),
              not(endgameSubmissions.deleted),
            ),
          )
      : [],
    session ? getUserSubmissions(session.uid) : [],
    promiseCfg,
  ]);
  const canExpire = q
    ? db
        .select({ queue: endgameSubmissions.queue })
        .from(endgameSubmissions)
        .where(
          and(
            not(endgameSubmissions.paid),
            lt(endgameSubmissions.queue, q.queue),
          ),
        )
        .then((e) => e.length)
    : 0;

  const closed = !q && !!(config.locked || config.full);

  const checkout =
    q && !q.paid ? await getOrderCheckout("rubgram", q.id) : null;

  const queueStatus = q
    ? q.paid
      ? "ยืนยันคิวแล้ว"
      : "รอชำระเงิน"
    : config.locked
      ? "ปิดรับแล้ว"
      : config.full
        ? "คิวเต็มแล้ว"
        : "เปิดรับคิว";

  return (
    <QueueAvailability closed={closed} full={!!config.full}>
      <DiscordLoginGate authenticated={!!session} bypass={closed}>
        <WelcomeScreening
          gate
          session={session}
          userSubs={userSubs}
          bypass={!!q || closed}
        >
          <EndgameFormWrapper id="mainform">
            <PublicService
              desktopAsideOnly={!q?.paid}
              title="รับกรรมแทนทางบ้าน"
              description="รับเล่นคอนเทนต์เอนเกมเกนชินแทนคนดู เลือกบริการ ตรวจสอบยอด แล้วชำระเงินเพื่อยืนยันคิว"
              logo={banner}
              aside={
                <>
                  <ServiceInfo title="สถานะบริการ">
                    <p className="text-lg font-semibold text-foreground">
                      {queueStatus}
                    </p>
                    <p>
                      ขณะนี้มี {count} คิว /{" "}
                      {config.limit < 0 ? "ไม่จำกัด" : `${config.limit} คิว`}
                    </p>
                    {!q && <PriceEstimation />}
                  </ServiceInfo>
                  <ServiceInfo title="ก่อนใช้บริการ">
                    <p>ตรวจสอบราคาและกฎก่อนยืนยัน เมื่อถึงคิวจะเรียกผ่าน Discord</p>
                    <RulesDialog>
                      <Button variant="outline" type="button">
                        <BookAlert /> อ่านกฎทั้งหมด
                      </Button>
                    </RulesDialog>
                    <Button variant="outline" asChild>
                      <Link href="/donate">
                        <CircleDollarSign /> โดเนทลัดคิว
                      </Link>
                    </Button>
                  </ServiceInfo>
                </>
              }
            >
              <div className="flex min-w-0 flex-col gap-6 w-full">
                {q ? (
                  !q.paid ? (
                    ""
                  ) : (
                    <div
                      aria-live="polite"
                      className="flex flex-col items-start gap-4 border-b pb-6"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-3xl font-bold">
                          คิวของคุณคือหมายเลข
                        </span>
                        <span className="text-5xl font-bold">{q.queue}</span>
                        <Conditional c={canExpire}>
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <SimpleTooltip text="มีบางคิวก่อนหน้าของคุณยังไม่ได้ชำระเงิน">
                              <AlertCircle size={16} />
                            </SimpleTooltip>
                            เลขคิวของคุณอาจมีการเปลื่ยนแปลง
                          </span>
                        </Conditional>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <SubmissionListModal subs={userSubs}>
                          <Button variant="outline" size="sm">
                            <List /> รายการคิว
                          </Button>
                        </SubmissionListModal>
                        <SubmitAnotherButton />
                      </div>
                    </div>
                  )
                ) : null}
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-semibold">
                    {q
                      ? q.paid
                        ? "คิวของคุณ"
                        : "ชำระเงินและยืนยันคิว"
                      : "เลือกบริการ"}
                  </h2>
                </div>
                <fieldset
                  disabled={!!q?.paid || (!q && (config.locked || config.full))}
                  inert={!!q?.paid || (!q && (config.locked || config.full))}
                  className="contents"
                >
                  <div
                    className={q ? "flex min-w-0 justify-center" : "min-w-0"}
                  >
                    {q ? (
                      !q.paid && (
                        <AstralPayment
                          initial={checkout}
                          cancelControl={
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  type="button"
                                  className="w-full text-muted-foreground"
                                >
                                  ยกเลิกรายการ
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>แน่ใจหรอ</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    ต้องการยกเลิกการชำระเงินและคิวของคุณหรือไม่
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>ไม่ยกเลิก</AlertDialogCancel>
                                  <CancelButton sid={q.id} />
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          }
                          price={q.price}
                          start={startRubgramPayment.bind(null, q.id)}
                        />
                      )
                    ) : (
                      <>
                        <div className="flex flex-col gap-3">
                          <div className="grid gap-2">
                            <Label htmlFor="name">ชื่อ*</Label>
                            <Input
                              id="name"
                              name="name"
                              type="text"
                              placeholder={session?.display || "ชื่อของคุณ"}
                              autoComplete="name"
                              maxLength={32}
                              required
                            />
                          </div>

                          <div className="grid gap-2">
                            <Label htmlFor="server">เซิร์ฟเวอร์*</Label>
                            <Select name="server">
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="เลือกเซิร์ฟเวอร์ที่คุณอยู่" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  <SelectLabel>เซิร์ฟเวอร์</SelectLabel>
                                  <SelectItem value="as">Asia</SelectItem>
                                  <SelectItem value="us">America</SelectItem>
                                  <SelectItem value="eu">Europe</SelectItem>
                                  <SelectItem value="tw">TW, HK, MO</SelectItem>
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          </div>

                          <ServiceSelector {...{ count, ...config }} />
                        </div>
                        <input
                          hidden
                          name="user"
                          readOnly
                          value={session?.uid || ""}
                        />
                      </>
                    )}
                  </div>
                  {!q && (
                    <div className="text-right lg:hidden">
                      <PriceEstimation />
                    </div>
                  )}
                  {!q && <PromptPayAgreement />}
                  <div className="flex flex-wrap items-center gap-3 border-t pt-6 justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <Suspense>
                        <LiveButton />
                      </Suspense>
                      {!q?.paid && (
                        <MobileQueueActions RulesDialog={RulesDialog} />
                      )}
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {!q?.paid && (
                        <MobileQueueInfo
                          count={count}
                          limit={config.limit}
                          status={queueStatus}
                        />
                      )}
                      <Kbd
                        className={
                          q?.paid ? undefined : "hidden lg:inline-flex"
                        }
                      >
                        {count} / {config.limit < 0 ? "∞" : config.limit} คิว
                      </Kbd>
                      {!q && (
                        <QueueSubmitButton disabled={closed}>
                          <SendHorizonal /> ดำเนินการต่อ
                        </QueueSubmitButton>
                      )}
                    </div>
                  </div>
                </fieldset>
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
              {sid && !q && !isNew && <ClearCookie />}
              <Watcher />
            </PublicService>
          </EndgameFormWrapper>
        </WelcomeScreening>
      </DiscordLoginGate>
    </QueueAvailability>
  );
}

import { AstralPayment } from "@/components/astral-payment";
import { getOrderCheckout } from "@/lib/astral-checkout";
import { startRubgramPayment } from "./api";
