"use client";

import { SendHorizonal } from "lucide-react";
import type { ReactNode } from "react";
import { useActionState, useState } from "react";
import { QueueServerSelect } from "@/components/queue-server-select";
import { SimpleTooltip } from "@/components/tooltip";
import { CardContent, CardFooter } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { submitGacha } from "./actions";
import { GachaCharacterPicker } from "./character-picker";
import { MAX_ROLL_COUNT } from "./roll-count";

export function GachaForm({
  characterOptions,
  display,
  canSubmit,
  count,
  limit,
  footerActions,
}: {
  characterOptions: { value: string; label: string }[];
  display: string;
  canSubmit: boolean;
  count: number;
  limit: number;
  footerActions: ReactNode;
}) {
  const [name, setName] = useState(display.slice(0, 32));
  const [selected, setSelected] = useState<string[]>([]);
  const [rollCount, setRollCount] = useState("");
  const [server, setServer] = useState("");
  const [error, submit, pending] = useActionState(submitGacha, "");
  return (
    <>
      <CardContent>
        <form
          id="gacha-form"
          action={submit}
          inert={!canSubmit}
          className="grid gap-3"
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
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <div className="flex gap-2">{footerActions}</div>
        <div className="flex items-center gap-2">
          <Kbd>
            {count} / {limit < 0 ? "∞" : limit} คิว
          </Kbd>
          <SimpleTooltip text="ลงคิว">
            <Button
              form="gacha-form"
              type="submit"
              aria-label="ลงคิว"
              disabled={!canSubmit || pending || !characterOptions.length}
            >
              {pending ? <Spinner /> : <SendHorizonal />}
            </Button>
          </SimpleTooltip>
        </div>
      </CardFooter>
    </>
  );
}
