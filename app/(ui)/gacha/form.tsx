"use client";

import { BookAlert, SendHorizonal } from "lucide-react";
import { type ReactNode, useActionState, useState } from "react";
import { MobileQueueInfo } from "@/components/mobile-queue-info";
import { QueueServerSelect } from "@/components/queue-server-select";
import { ServiceGate } from "@/components/service-gate";
import { SimpleTooltip } from "@/components/tooltip";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { RulesDialog } from "../rubgram/rules";
import { submitGacha } from "./actions";
import { GachaCharacterPicker } from "./character-picker";
import { MAX_ROLL_COUNT } from "./roll-count";

export function GachaRulesGate({
  blocked,
  rules,
  children,
}: {
  blocked: boolean;
  rules: ReactNode;
  children: ReactNode;
}) {
  const [agreed, setAgreed] = useState(false);
  return (
    <ServiceGate
      blocked={blocked && !agreed}
      icon={<BookAlert />}
      title="อ่านกฎก่อนลงคิว"
      description="กรุณาอ่านกฎและกดยอมรับก่อนกรอกข้อมูลลงคิว"
      action={
        <RulesDialog rules={rules} onAccept={() => setAgreed(true)}>
          <Button type="button">
            <BookAlert aria-hidden="true" /> อ่านกฎและดำเนินการต่อ
          </Button>
        </RulesDialog>
      }
    >
      {children}
    </ServiceGate>
  );
}

export function GachaForm({
  characterOptions,
  display,
  loginAction,
  canSubmit,
  count,
  limit,
  status,
  actions,
}: {
  characterOptions: { value: string; label: string }[];
  display: string;
  loginAction: () => Promise<void>;
  canSubmit: boolean;
  count: number;
  limit: number;
  status: string;
  actions: ReactNode;
}) {
  const [name, setName] = useState(display.slice(0, 32));
  const [selected, setSelected] = useState<string[]>([]);
  const [rollCount, setRollCount] = useState("");
  const [server, setServer] = useState("");
  const [error, submit, pending] = useActionState(submitGacha, "");
  return (
    <>
      {canSubmit && (
        <span className="text-xs text-muted-foreground">
          กำลังล็อกอินในฐานะ <b>{display}</b>{" "}
          <button
            type="button"
            className="cursor-pointer underline"
            onClick={loginAction}
          >
            สลับบัญชี?
          </button>
        </span>
      )}
      <div className="min-w-0">
        <form
          id="gacha-form"
          action={submit}
          inert={!canSubmit}
          className="grid w-full gap-3"
        >
          <FieldGroup className="gap-3">
            <Field>
              <FieldLabel htmlFor="gacha-name">ชื่อในเกม</FieldLabel>
              <Input
                id="gacha-name"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={32}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="gacha-server">เซิร์ฟเวอร์</FieldLabel>
              <QueueServerSelect
                id="gacha-server"
                name="server"
                value={server}
                onValueChange={setServer}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="gacha-characters">ตัวละคร</FieldLabel>
              <GachaCharacterPicker
                id="gacha-characters"
                options={characterOptions}
                value={selected}
                onValueChange={setSelected}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="gacha-roll-count">
                จำนวนโรล (ไม่บังคับ)
              </FieldLabel>
              <Input
                id="gacha-roll-count"
                name="rollCount"
                type="number"
                min={1}
                max={MAX_ROLL_COUNT}
                step={1}
                value={rollCount}
                onChange={(event) => setRollCount(event.target.value)}
              />
            </Field>
          </FieldGroup>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
        {canSubmit && characterOptions.length === 0 && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            โหลดรายการตัวละครไม่สำเร็จ{" "}
            <a className="underline" href="/gacha">
              ลองใหม่
            </a>
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
        <div className="ml-auto flex items-center gap-2">
          <MobileQueueInfo count={count} limit={limit} status={status} />
          <Kbd className="hidden lg:inline-flex">
            {count} / {limit < 0 ? "∞" : limit} คิว
          </Kbd>
          <SimpleTooltip text="ลงคิว">
            <Button
              form="gacha-form"
              type="submit"
              aria-label="ลงคิว"
              disabled={!canSubmit || pending || !characterOptions.length}
            >
              {pending ? <Spinner /> : <SendHorizonal />} ลงคิว
            </Button>
          </SimpleTooltip>
        </div>
      </div>
    </>
  );
}
