import { desc, eq, sql } from "drizzle-orm";
import { BookAlert, List, X } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import banner from "#/logos/rubgram.webp";
import { AstralPayment } from "@/components/astral-payment";
import {
  PublicService,
  QueueAvailability,
  ServiceInfo,
} from "@/components/public-service";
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
import { Kbd } from "@/components/ui/kbd";
import { getOrderCheckout } from "@/lib/astral-checkout";
import { primaryDb } from "@/lib/db";
import { repairTickets } from "@/lib/db/schema";
import { LiveButton } from "../artifact/live";
import { Watcher } from "../rubgram/admin/client";
import { getDiscordSession, loginRepairDiscord } from "../rubgram/api";
import { DiscordLoginGate, WelcomeScreening } from "../rubgram/client";
import { RulesDialog } from "../rubgram/rules";
import {
  cancelOwnRepair,
  expireRepairTickets,
  getRepairConfig,
  startRepairPayment,
} from "./actions";
import { RepairForm } from "./form";

export const metadata: Metadata = {
  title: "ซ่อมไอดี",
  description: "รับฟาร์มชั่วโมงและแก้สถิติที่ค้างให้ไอดีของคนดู",
};

const statusLabel = {
  pending: "รอคิว",
  done: "เสร็จแล้ว",
  cancelled: "ยกเลิกแล้ว",
  expired: "หมดเวลาชำระ",
} as const;

export default async function RepairPage() {
  const session = await getDiscordSession();
  await expireRepairTickets();
  const config = await getRepairConfig();
  const [ticket] = session
    ? await primaryDb
        .select({
          id: repairTickets.id,
          ticket: repairTickets.ticket,
          status: repairTickets.status,
          paid: repairTickets.paid,
          price: repairTickets.price,
          expires: repairTickets.expires,
          hours: repairTickets.hours,
          services: repairTickets.services,
          position: sql<number>`(
            select count(*)::int from ${repairTickets} t2
            where t2.status = 'pending' and t2.paid
              and t2.ticket <= ${repairTickets.ticket}
          )`,
        })
        .from(repairTickets)
        .where(eq(repairTickets.user, session.uid))
        .orderBy(
          sql`(${repairTickets.status} = 'pending') desc`,
          desc(repairTickets.ticket),
        )
        .limit(1)
    : [];
  const active = ticket?.status === "pending" ? ticket : undefined;

  const rules = (
    <p>
      ซ่อมไอดีทำบนไอดีของคุณโดยตรง ห้ามล็อกอินเข้าเกมระหว่างรอและระหว่างดำเนินการ
      หากลงคิวแล้วไม่ชำระเงินภายใน 20 นาที คิวจะถูกยกเลิกอัตโนมัติ
    </p>
  );
  const closed = !active && (config.locked || config.full || config.noServices);
  const canSubmit = !active && !closed && !!session;
  const checkout =
    active && !active.paid ? await getOrderCheckout("repair", active.id) : null;
  const stateLabel = active
    ? active.paid
      ? "ยืนยันคิวแล้ว"
      : "รอชำระเงิน"
    : config.noServices
      ? "ยังไม่เปิดให้บริการ"
      : config.locked
        ? "ปิดรับแล้ว"
        : config.full
          ? "คิวเต็มแล้ว"
          : "เปิดรับคิว";

  return (
    <QueueAvailability closed={closed} full={config.full && !config.locked}>
      <DiscordLoginGate
        authenticated={!!session}
        bypass={closed}
        loginAction={loginRepairDiscord}
        event="repair_discord_login_initiated"
        title="เข้าสู่ระบบเพื่อลงคิวซ่อมไอดี"
      >
        <PublicService
          title="ซ่อมไอดี"
          description="ฟาร์มชั่วโมงและแก้สถิติที่ค้างให้ไอดีของคุณ บอกปัญหา เลือกบริการ แล้วชำระเงินเพื่อยืนยันคิว"
          logo={banner}
          aside={
            <>
              <ServiceInfo title="สถานะบริการ">
                <p className="text-lg font-semibold text-foreground">
                  {stateLabel}
                </p>
                <p>
                  ขณะนี้มี {config.count} คิว /{" "}
                  {config.limit < 0 ? "ไม่จำกัด" : `${config.limit} คิว`}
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
            {active ? (
              <div className="flex flex-col items-start gap-4">
                {active.paid ? (
                  <div
                    aria-live="polite"
                    className="flex flex-col items-center gap-1"
                  >
                    <span className="text-3xl font-bold">คิวของคุณคือหมายเลข</span>
                    <span className="text-5xl font-bold">
                      {active.position}
                    </span>
                    <span className="text-muted-foreground">
                      {active.services.map((s) => s.label).join(", ")} ·{" "}
                      {active.hours} ชม.
                    </span>
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold">ชำระเงินและยืนยันคิว</h2>
                    <AstralPayment
                      initial={checkout}
                      price={active.price}
                      start={startRepairPayment.bind(null, active.id)}
                    />
                  </>
                )}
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
                      <form action={cancelOwnRepair.bind(null, active.id)}>
                        <Button type="submit" variant="destructive">
                          ยกเลิกคิว
                        </Button>
                      </form>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ) : (
              <>
                {ticket && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <List className="size-4" /> คิวล่าสุดของคุณ #{ticket.ticket}{" "}
                    <Kbd>{statusLabel[ticket.status]}</Kbd>
                  </p>
                )}
                <WelcomeScreening
                  session={session ? { display: session.display } : undefined}
                  rules={rules}
                  loginAction={loginRepairDiscord}
                  bypass={closed}
                >
                  {config.noServices ? (
                    <p className="text-sm text-muted-foreground">
                      ยังไม่มีรายการบริการ กรุณารอประกาศเปิดให้บริการ
                    </p>
                  ) : (
                    <RepairForm
                      display={session?.display ?? ""}
                      services={config.services}
                      free={config.free > 0}
                      canSubmit={canSubmit}
                      count={config.count}
                      limit={config.limit}
                    />
                  )}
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
          <Watcher queue="repair" />
        </PublicService>
      </DiscordLoginGate>
    </QueueAvailability>
  );
}
