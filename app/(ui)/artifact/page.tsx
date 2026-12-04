import { eq, isNotNull, sql } from "drizzle-orm";
import {
  BookAlert,
  CircleDollarSign,
  PencilIcon,
  SendHorizonal,
} from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import banner from "#/logos/artifact.webp";
import { ActionButton } from "@/components/action-button";
import { ComboBox } from "@/components/combobox";
import { PublicService, ServiceInfo } from "@/components/public-service";
import { SimpleTooltip } from "@/components/tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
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
      label: characters.name,
      value: characters.name,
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

  return (
    <PublicService
      contentFirst
      title="เสือกไอดีชาวบ้าน"
      description="ลงคิวดูอาร์ติแฟกต์เกนชินในไลฟ์สตรีม เลือกตัวละครและฝากคำถามที่อยากให้บัซช่วยดู"
      logo={banner}
      aside={
        <>
          <ServiceInfo title="กฎการลงคิว">
            <p>คิวฟรีดูให้หนึ่งตัวละคร และเริ่มลงคิวใหม่ทุกครั้งหลังจบสตรีม</p>
            <RulesDialog>
              <Button variant="destructive" type="button">
                <BookAlert /> อ่านกฎทั้งหมด
              </Button>
            </RulesDialog>
            <Button variant="outline" asChild>
              <Link href="/donate">
                <CircleDollarSign /> โดเนทลัดคิว
              </Link>
            </Button>
          </ServiceInfo>
          <ServiceInfo title="สถานะคิว">
            <p className="text-lg font-semibold text-foreground">
              {config.locked
                ? "ยังไม่เปิดรับคิว"
                : config.limit >= 0 && count >= config.limit
                  ? "คิวเต็มแล้ว"
                  : "เปิดรับคิว"}
            </p>
            <p>
              {count} / {config.limit < 0 ? "∞" : config.limit} คิว
            </p>
            {editing && <p>กำลังแก้ไขข้อมูลคิวของคุณ</p>}
          </ServiceInfo>
        </>
      }
    >
      <div className="flex min-w-0 flex-col gap-6 w-full">
        {editing ? (
          ""
        ) : q ? (
          <div
            aria-live="polite"
            className="flex flex-col items-start gap-4 border-b pb-6"
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl font-bold">คิวของคุณคือหมายเลข</span>
              <span className="text-5xl font-bold">{q.queue}</span>
            </div>
            {q.edits < 5 && !q.checked ? (
              <SimpleTooltip text="แก้ไข">
                <Button variant="outline" asChild>
                  <Link href={`?edit=${q.editToken}`}>
                    <PencilIcon /> แก้ไขข้อมูล
                  </Link>
                </Button>
              </SimpleTooltip>
            ) : (
              <Button variant="outline" disabled>
                <PencilIcon />
                แก้ไม่ได้แล้ว
              </Button>
            )}
          </div>
        ) : config.locked ? (
          <div
            aria-live="polite"
            className="flex flex-col items-start gap-4 border-b pb-6"
          >
            <span className="text-3xl font-bold">ยังไม่เปิดรับคิว</span>
          </div>
        ) : config.limit >= 0 && count >= config.limit ? (
          <div
            aria-live="polite"
            className="flex flex-col items-start gap-4 border-b pb-6"
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl font-bold">คิวเต็มแล้ว</span>
              <span className="text-2xl font-bold">ต้องโดเนทลัดคิวแล้วล่ะ</span>
              <SimpleTooltip text="โดเนทลัดคิว ขั้นต่ำ 10 บาท" side="bottom">
                <Link href="/donate" target="_blank" rel="noreferrer">
                  <Button type="button">
                    <CircleDollarSign /> โดเนทลัดคิว
                  </Button>
                </Link>
              </SimpleTooltip>
            </div>
          </div>
        ) : null}
        <Disclaimer
          bypass={
            !!editing ||
            !!q ||
            config.locked ||
            (config.limit >= 0 && count >= config.limit)
          }
        >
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
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">
                {editing ? "แก้ไขข้อมูล" : "ข้อมูลลงคิว"}
              </h2>
            </div>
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
                      placeholder="Mr.Buzz"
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
                        <ComboBox
                          placeholder="ค้นหาตัวละคร"
                          id="character"
                          name="character"
                          data={clist}
                          className="w-full bg-transparent! hover:bg-accent!"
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
                <div className="flex flex-wrap gap-2">
                  {editing ? (
                    <Button variant="destructive" asChild>
                      <Link href="?">ยกเลิก</Link>
                    </Button>
                  ) : (
                    <Suspense>
                      <LiveButton />
                    </Suspense>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Kbd>
                    {count} / {config.limit < 0 ? "∞" : config.limit} คิว
                  </Kbd>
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
        </Disclaimer>
      </div>
      {sid && !q && <ClearCookie />}
      <WarningDialog />
    </PublicService>
  );
}
