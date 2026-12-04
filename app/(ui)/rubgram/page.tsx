import { and, eq, gt, lt, not, or, sql } from "drizzle-orm";
import {
  AlertCircle,
  BookAlert,
  CircleDollarSign,
  List,
  SendHorizonal,
  X,
} from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import QRCode from "react-qr-code";
import Link from "next/link";
import { Suspense } from "react";
import banner from "#/logos/rubgram.webp";
import { PublicService, ServiceInfo } from "@/components/public-service";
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
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { db } from "@/lib/db";
import { endgameSubmissions } from "@/lib/db/schema";
import { LiveButton } from "../artifact/live";
import { Watcher } from "./admin/client";
import { getDiscordSession, getEndgameConfig, getUserSubmissions } from "./api";
import {
  CancelButton,
  ClearCookie,
  Countdown,
  DownloadButton,
  PriceEstimation,
  ServiceSelector,
  SubmissionListModal,
  SubmitAnotherButton,
  WelcomeScreening,
} from "./client";
import { EndgameFormWrapper } from "./form";
import { RulesDialog } from "./rules";
import { ActionButton } from "@/components/action-button";
import { generateQrcode } from "../donate/api";
import { Conditional } from "@/components/conditional";
import { SlipUpload } from "./admin/@modal/manual/client";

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
      ? db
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
            paid: endgameSubmissions.paid,
            price: endgameSubmissions.price,
            expires: endgameSubmissions.expires,
          })
          .from(endgameSubmissions)
          .where(
            and(
              or(
                eq(endgameSubmissions.id, sid.value),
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

  const qrcode = q ? await generateQrcode(q.price) : "";

  return (
    <EndgameFormWrapper id="mainform" type={q ? "payment" : "registration"}>
      <PublicService
        title="รับกรรมแทนทางบ้าน"
        description="รับเล่นคอนเทนต์เอนเกมเกนชินแทนคนดู เลือกบริการ ตรวจสอบยอด แล้วชำระเงินเพื่อยืนยันคิว"
        logo={banner}
        aside={
          <>
            <ServiceInfo title="สถานะบริการ">
              <p className="text-lg font-semibold text-foreground">
                {q
                  ? q.paid
                    ? "ยืนยันคิวแล้ว"
                    : "รอชำระเงิน"
                  : config.locked
                    ? "ยังไม่เปิดรับคิว"
                    : config.full
                      ? "คิวเต็มแล้ว"
                      : "เปิดรับคิว"}
              </p>
              <p>
                {count} / {config.limit < 0 ? "∞" : config.limit} คิว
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
        <Card className="w-full">
          {q ? (
            !q.paid ? (
              ""
            ) : (
              <div
                role="status"
                className="flex flex-col items-start gap-4 border-b p-6"
              >
                <div className="flex flex-col items-center gap-1">
                  <span className="text-3xl font-bold">คิวของคุณคือหมายเลข</span>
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
          ) : config.locked ? (
            <div
              role="status"
              className="flex flex-col items-start gap-4 border-b p-6"
            >
              <span className="text-3xl font-bold">ยังไม่เปิดรับคิว</span>
            </div>
          ) : config.full ? (
            <div
              role="status"
              className="flex flex-col items-start gap-4 border-b p-6"
            >
              <div className="flex flex-col items-center gap-1">
                <span className="text-3xl font-bold">คิวเต็มแล้ว</span>
              </div>
            </div>
          ) : null}
          <CardHeader>
            <CardTitle>
              {q ? (q.paid ? "คิวของคุณ" : "ชำระเงินและยืนยันคิว") : "เลือกบริการ"}
            </CardTitle>
          </CardHeader>
          <WelcomeScreening
            {...{ session, userSubs }}
            bypass={!!q || config.locked || config.full}
          >
            <fieldset
              disabled={!!q?.paid || (!q && (config.locked || config.full))}
              inert={!!q?.paid || (!q && (config.locked || config.full))}
              className="contents"
            >
              <CardContent>
                {q ? (
                  <>
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex w-full flex-col gap-4 sm:flex-row">

                        <div className="shrink-0 rounded bg-white p-1">
                          <QRCode value={qrcode} size={128 - 8} />
                        </div>
                        <div className="relative flex min-w-0 flex-col">
                          <span className="text-lg font-bold">
                            ยอดชำระ {q.price} บาท{" "}
                            {q.expires && (
                              <Kbd suppressHydrationWarning>
                                <Countdown time={q.expires} refreshWhenOver />
                              </Kbd>
                            )}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            ผู้รับ: นาย พัชรพล พลพันธุ์
                          </span>
                          <span className="text-sm text-muted-foreground">
                            บัญชี: xxx-x-x8666-x
                          </span>
                          <span className="text-sm text-muted-foreground">
                            เลขที่อ้างอิง: 004999056945438
                          </span>
                          <DownloadButton />
                        </div>
                      </div>
                      <div className="flex flex-col w-full">
                        <SlipUpload />
                      </div>
                    </div>
                    <input hidden name="sid" readOnly value={sid?.value} />
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-3">
                      <div className="grid gap-2">
                        <Label htmlFor="name">ชื่อ*</Label>
                        <Input
                          id="name"
                          name="name"
                          type="text"
                          placeholder={session?.display || "Mr. Buzz"}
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
              </CardContent>
              <CardFooter className="flex flex-wrap justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <SimpleTooltip text="ลัดคิว 50 บาท (ไม่รวมยอดที่ต้องจ่าย)">
                    <Link href="/donate" target="_blank" rel="noreferrer">
                      <Button
                        variant="outline"
                        className={
                          config.limit >= 0 && count >= config.limit
                            ? "animate-pulse border-white! bg-emerald-600!"
                            : ""
                        }
                        type="button"
                      >
                        <CircleDollarSign /> โดเนท
                      </Button>
                    </Link>
                  </SimpleTooltip>
                  <Tooltip>
                    <RulesDialog>
                      <TooltipTrigger asChild>
                        <Button variant="destructive" type="button">
                          <BookAlert /> กฎ
                        </Button>
                      </TooltipTrigger>
                    </RulesDialog>
                    <TooltipContent>อ่านกฏการลงคิว</TooltipContent>
                  </Tooltip>
                  {q && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" type="button">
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
                          <CancelButton sid={sid?.value ?? ""} />
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                  <Suspense>
                    <LiveButton />
                  </Suspense>
                </div>
                <div className="flex items-center gap-2">
                  <Kbd>
                    {count} / {config.limit < 0 ? "∞" : config.limit} คิว
                  </Kbd>
                  <SimpleTooltip text="ถัดไป">
                    <ActionButton
                      action="provider"
                      type="submit"
                      form="mainform"
                      disabled={
                        q?.paid ||
                        config.locked ||
                        (config.limit >= 0 && count >= config.limit)
                      }
                    >
                      <SendHorizonal /> {q ? "ยืนยันการชำระเงิน" : "ดำเนินการต่อ"}
                    </ActionButton>
                  </SimpleTooltip>
                </div>
              </CardFooter>
            </fieldset>
          </WelcomeScreening>
        </Card>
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
  );
}
