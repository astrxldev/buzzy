import { eq, isNotNull, sql } from "drizzle-orm";
import {
  BookAlert,
  BookOpen,
  CircleCheck,
  CircleDollarSign,
  CirclePause,
  ListOrdered,
  LockKeyhole,
  PencilIcon,
  SendHorizonal,
  TicketCheck,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import banner from "#/logos/artifact.webp";
import { ActionButton } from "@/components/action-button";
import { CharacterSelect } from "@/components/catalog-select";
import {
  MobileQueueActions,
  MobileQueueInfo,
} from "@/components/mobile-queue-info";
import {
  PublicService,
  QueueAvailability,
  ServiceInfo,
} from "@/components/public-service";
import { ServiceGate } from "@/components/service-gate";
import { SimpleTooltip } from "@/components/tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getArtifactConfig } from "@/lib/api";
import { db } from "@/lib/db";
import { characters, submissions } from "@/lib/db/schema";
import {
  CharacterChooser,
  ClearCookie,
  Disclaimer,
  WarningDialog,
} from "./client";
import { ArtifactFormWrapper } from "./form";
import { LiveButton } from "./live";
import { RulesDialog } from "./rules";

export const metadata: Metadata = {
  title: "เสือกไอดีชาวบ้าน",
  description: "ระบบลงคิวดูอาร์ติแฟกต์เกนชินในไลฟ์สตรีม",
};

export default async function ArtifactFormPage({
  searchParams,
}: PageProps<"/artifact">) {
  const cookie = await cookies();
  const sid = cookie.get("sid");
  const [q] = sid?.value
    ? await db.select().from(submissions).where(eq(submissions.id, sid.value))
    : [];
  const clist = await db
    .select({
      name: characters.name,
      image: characters.image,
      stars: characters.stars,
    })
    .from(characters)
    .orderBy(characters.name);
  const config = await getArtifactConfig();
  const count = await db
    .select({ a: sql`NULL` })
    .from(submissions)
    .where(isNotNull(submissions.queue))
    .then((e) => e.length);
  const { edit: searchEdit } = await searchParams;
  const editing = q && searchEdit === q.editToken && q.edits < 5;

  const full = config.limit >= 0 && count >= config.limit;
  const closed = !editing && !q && (config.locked || full);
  const QueueStatusIcon = config.locked
    ? LockKeyhole
    : full
      ? CirclePause
      : CircleCheck;
  const queueStatusColor = config.locked
    ? "text-rose-600 dark:text-rose-400"
    : full
      ? "text-amber-600 dark:text-amber-400"
      : "text-emerald-600 dark:text-emerald-400";

  const queueStatus = config.locked ? "ปิดรับแล้ว" : full ? "คิวเต็มแล้ว" : "เปิดรับคิว";

  return (
    <QueueAvailability closed={closed} full={full}>
      <ServiceGate
        blocked={!!q && !editing}
        icon={<TicketCheck />}
        title="คิวของคุณคือหมายเลข"
        description={
          <span
            aria-live="polite"
            className="text-5xl font-bold text-foreground"
          >
            {q?.queue}
          </span>
        }
        action={
          q &&
          (q.edits < 5 && !q.checked ? (
            <Button variant="outline" asChild>
              <Link href={`?edit=${q.editToken}`}>
                <PencilIcon /> แก้ไขข้อมูล
              </Link>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              <PencilIcon /> แก้ไม่ได้แล้ว
            </Button>
          ))
        }
      >
        <Disclaimer bypass={!!editing || !!q || closed}>
          <PublicService
            contentFirst
            desktopAsideOnly
            title="เสือกไอดีชาวบ้าน"
            description="ลงคิวดูอาร์ติแฟกต์เกนชินในไลฟ์สตรีม เลือกตัวละครและฝากคำถามเกี่ยวกับอาร์ติแฟกต์"
            logo={banner}
            aside={
              <div className="flex flex-col gap-6 [&>div+div]:pt-0">
                <ServiceInfo
                  title={
                    <>
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <BookOpen className="size-4" aria-hidden="true" />
                      </span>
                      กฎการลงคิว
                    </>
                  }
                >
                  <p>คิวฟรีดูให้หนึ่งตัวละคร และเริ่มลงคิวใหม่ทุกครั้งหลังจบสตรีม</p>
                  <RulesDialog>
                    <Button variant="destructive" type="button">
                      <BookAlert /> อ่านกฎทั้งหมด
                    </Button>
                  </RulesDialog>
                  <Button variant="outline" asChild>
                    <Link href="/donate">
                      <CircleDollarSign aria-hidden="true" /> โดเนทลัดคิว
                    </Link>
                  </Button>
                </ServiceInfo>
                <ServiceInfo
                  title={
                    <>
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                        <ListOrdered className="size-4" aria-hidden="true" />
                      </span>
                      สถานะคิว
                    </>
                  }
                >
                  <p
                    className={`flex items-center gap-2 text-lg font-semibold ${queueStatusColor}`}
                  >
                    <QueueStatusIcon
                      className="size-5 shrink-0"
                      aria-hidden="true"
                    />
                    {queueStatus}
                  </p>
                  <p className="flex items-start gap-2">
                    <UsersRound
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      ขณะนี้มี{" "}
                      <span className="font-semibold text-foreground">
                        {count}
                      </span>{" "}
                      คิว / {config.limit < 0 ? "ไม่จำกัด" : `${config.limit} คิว`}
                    </span>
                  </p>
                  {editing && <p>กำลังแก้ไขข้อมูลคิวของคุณ</p>}
                </ServiceInfo>
              </div>
            }
          >
            <div className="flex min-w-0 flex-col gap-6 w-full">
              <fieldset
                disabled={
                  !editing &&
                  (!!q ||
                    config.locked ||
                    (config.limit >= 0 && count >= config.limit))
                }
                inert={
                  !editing &&
                  (!!q ||
                    config.locked ||
                    (config.limit >= 0 && count >= config.limit))
                }
                className="contents"
              >
                <ArtifactFormWrapper
                  id="mainform"
                  edit={q ? { token: q.editToken, sub: q.id } : undefined}
                  enka={config.enka}
                  className="contents"
                >
                  <div className="min-w-0">
                    <div className="flex flex-col gap-3">
                      <div className="grid gap-2">
                        <Label htmlFor="name">ชื่อ*</Label>
                        <Input
                          id="name"
                          name="name"
                          type="text"
                          placeholder="ชื่อของคุณ"
                          autoComplete="name"
                          maxLength={64}
                          required
                          defaultValue={editing ? q.name : undefined}
                        />
                      </div>
                      {config.enka ? (
                        editing ? (
                          <CharacterChooser
                            clist={clist}
                            uid={q.uid}
                            char={q.char ?? undefined}
                          />
                        ) : (
                          <CharacterChooser clist={clist} />
                        )
                      ) : (
                        <>
                          <div className="grid gap-2">
                            <Label htmlFor="uid">UID*</Label>
                            <Input
                              id="uid"
                              name="uid"
                              type="number"
                              required
                              placeholder="814006303"
                              maxLength={10}
                              defaultValue={editing ? q.uid : undefined}
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="character">ตัวละคร*</Label>
                            <CharacterSelect
                              items={clist}
                              defaultValue={
                                editing ? (q.char ?? undefined) : undefined
                              }
                            />
                          </div>
                        </>
                      )}
                      <div className="grid gap-2">
                        <Label htmlFor="comment">ข้อความเพิ่มเติม</Label>
                        <Textarea
                          id="comment"
                          name="comment"
                          placeholder="เช่น Er พอไหมครับ, คริสวยยังครับ (ไม่บังคับ)"
                          maxLength={1024}
                          defaultValue={editing ? q.comment : undefined}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 border-t pt-6 justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      {editing ? (
                        <Button variant="destructive" asChild>
                          <Link href="?">ยกเลิก</Link>
                        </Button>
                      ) : (
                        <Suspense>
                          <LiveButton />
                        </Suspense>
                      )}
                      <MobileQueueActions RulesDialog={RulesDialog} />
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <MobileQueueInfo
                        count={count}
                        limit={config.limit}
                        status={
                          <span className={queueStatusColor}>
                            {queueStatus}
                          </span>
                        }
                      />
                      <SimpleTooltip text="ส่งเลยจัฟลูกพี่">
                        <ActionButton
                          type="submit"
                          form="mainform"
                          action="provider"
                          disabled={
                            (!!q ||
                              config.locked ||
                              (config.limit >= 0 && count >= config.limit)) &&
                            !editing
                          }
                        >
                          {editing ? <PencilIcon /> : <SendHorizonal />}
                          {editing ? "บันทึก" : "ลงคิว"}
                        </ActionButton>
                      </SimpleTooltip>
                    </div>
                  </div>
                </ArtifactFormWrapper>
              </fieldset>
            </div>
            {sid && !q && <ClearCookie />}
            <WarningDialog />
          </PublicService>
        </Disclaimer>
      </ServiceGate>
    </QueueAvailability>
  );
}
