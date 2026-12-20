"use client";

import { Check, ScrollText, SendHorizonal } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { QueueServerSelect } from "@/components/queue-server-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Countdown } from "../rubgram/client";
import { submitRepair, submitRepairPayment } from "./actions";
import {
  calcRepairPrice,
  MAX_PROBLEM_LENGTH,
  MAX_REPAIR_HOURS,
  type RepairCatalogue,
} from "./pricing";

export function RepairForm({
  display,
  services,
  free,
  canSubmit,
  count,
  limit,
}: {
  display: string;
  services: RepairCatalogue;
  free: boolean;
  canSubmit: boolean;
  count: number;
  limit: number;
}) {
  const [name, setName] = useState(display.slice(0, 32));
  const [server, setServer] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [hours, setHours] = useState("1");
  const [error, submit, pending] = useActionState(submitRepair, "");
  const chosen = services.filter((s) => selected.includes(s.id));
  const parsedHours = /^\d{1,3}$/.test(hours) ? Number(hours) : 0;
  const price = calcRepairPrice(chosen, parsedHours, free);
  return (
    <>
      <form
        id="repair-form"
        action={submit}
        inert={!canSubmit}
        className="grid max-w-md gap-3"
      >
        <FieldGroup className="gap-3">
          <Field>
            <FieldLabel htmlFor="repair-name">ชื่อ*</FieldLabel>
            <Input
              id="repair-name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="repair-server">เซิร์ฟเวอร์*</FieldLabel>
            <QueueServerSelect
              id="repair-server"
              name="server"
              value={server}
              onValueChange={setServer}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="repair-uid">UID ในเกม*</FieldLabel>
            <Input
              id="repair-uid"
              name="gameUid"
              inputMode="numeric"
              pattern="\d{9,10}"
              maxLength={10}
              required
            />
          </Field>
          <Field>
            <FieldLabel>บริการ*</FieldLabel>
            <div className="grid gap-2">
              {services.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md border p-2"
                >
                  <Checkbox
                    checked={selected.includes(s.id)}
                    onCheckedChange={(on) =>
                      setSelected((prev) =>
                        on ? [...prev, s.id] : prev.filter((v) => v !== s.id),
                      )
                    }
                  />
                  <span className="grow">{s.label}</span>
                  <Kbd>
                    {free ? (
                      <span className="text-emerald-500">ฟรี</span>
                    ) : (
                      <>
                        {s.hourlyPrice}{" "}
                        <span className="opacity-50">บาท/ชม.</span>
                      </>
                    )}
                  </Kbd>
                </label>
              ))}
            </div>
            {selected.map((id) => (
              <input key={id} type="hidden" name="service" value={id} />
            ))}
          </Field>
          <Field>
            <FieldLabel htmlFor="repair-hours">
              จำนวนชั่วโมง* (1-{MAX_REPAIR_HOURS})
            </FieldLabel>
            <Input
              id="repair-hours"
              name="hours"
              type="number"
              min={1}
              max={MAX_REPAIR_HOURS}
              step={1}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="repair-problem">ปัญหาที่ติดอยู่*</FieldLabel>
            <Textarea
              id="repair-problem"
              name="problem"
              rows={4}
              maxLength={MAX_PROBLEM_LENGTH}
              placeholder="เช่น สถิติหรือภารกิจที่ค้างอยู่ และสิ่งที่ลองแก้แล้ว"
              required
            />
          </Field>
        </FieldGroup>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-6">
          <Kbd>ทั้งหมด {price} บาท</Kbd>
          <Kbd>
            {count} / {limit < 0 ? "∞" : limit} คิว
          </Kbd>
          <Button type="submit" disabled={!canSubmit || pending}>
            {pending ? <Spinner /> : <SendHorizonal />} ดำเนินการต่อ
          </Button>
        </div>
      </form>
    </>
  );
}

export function RepairPayment({
  price,
  expires,
  qrcode,
}: {
  price: number;
  expires: Date | null;
  qrcode: string;
}) {
  const [error, submit, pending] = useActionState(submitRepairPayment, "");
  const ref = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState(false);
  return (
    <form action={submit} className="grid max-w-md gap-3">
      <div className="flex w-full flex-col gap-4 sm:flex-row">
        <div className="shrink-0 rounded bg-white p-1">
          <QRCode value={qrcode} size={120} />
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="text-lg font-bold">
            ยอดชำระ {price} บาท{" "}
            {expires && (
              <Kbd suppressHydrationWarning>
                <Countdown time={expires} refreshWhenOver />
              </Kbd>
            )}
          </span>
          <span className="text-sm text-muted-foreground">
            ผู้รับ: นาย พัชรพล พลพันธุ์
          </span>
          <span className="text-sm text-muted-foreground">
            บัญชี: xxx-x-x8666-x
          </span>
        </div>
      </div>
      <Button
        type="button"
        size="sm"
        variant="destructive"
        className={cn(picked && "bg-emerald-600!")}
        onClick={() => ref.current?.click()}
      >
        {picked ? <Check /> : <ScrollText />} อัพโหลดสลิป
      </Button>
      <input
        ref={ref}
        type="file"
        name="slip"
        accept="image/*"
        required
        hidden
        onChange={() => setPicked(!!ref.current?.files?.length)}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!picked || pending}>
        {pending ? <Spinner /> : <SendHorizonal />} ยืนยันการชำระเงิน
      </Button>
    </form>
  );
}
