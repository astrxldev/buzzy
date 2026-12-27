"use client";

import {
  ArrowRight,
  BookAlert,
  Check,
  Circle,
  Clock,
  Download,
  List,
  LogIn,
  Plus,
  ScrollText,
} from "lucide-react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ServiceGate } from "@/components/service-gate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectGroup,
  MultiSelectItem,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/components/ui/multi-select";
import { Spinner } from "@/components/ui/spinner";
import { shared } from "@/lib/comms";
import { cn } from "@/lib/utils";
import {
  calcPrice,
  cancel,
  type getDiscordSession,
  type getEndgameConfig,
  type getUserSubmissions,
  loginDiscord,
} from "./api";
import { RulesDialog } from "./rules";

function DiscordLoginButton({
  loginAction = loginDiscord,
  event = "rubgram_discord_login_initiated",
}: {
  loginAction?: () => Promise<void>;
  event?: string;
}) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        posthog.capture(event);
        try {
          await loginAction();
        } catch {
          toast.error("เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง");
        } finally {
          setPending(false);
        }
      }}
    >
      {pending ? <Spinner /> : <LogIn data-icon="inline-start" />} ล็อกอินด้วย
      Discord
    </Button>
  );
}

export function DiscordLoginGate({
  authenticated,
  bypass = false,
  loginAction,
  event,
  title = "เข้าสู่ระบบเพื่อใช้บริการรับกรรม",
  children,
}: {
  authenticated: boolean;
  bypass?: boolean;
  loginAction?: () => Promise<void>;
  event?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <ServiceGate
      blocked={!authenticated && !bypass}
      icon={<LogIn />}
      title={title}
      description="หากต้องการลงคิว ให้ล็อกอินด้วย Discord ก่อน"
      action={<DiscordLoginButton loginAction={loginAction} event={event} />}
    >
      {children}
    </ServiceGate>
  );
}

export function WelcomeScreening({
  session,
  userSubs,
  children,
  bypass = false,
  gate = false,
  loginAction = loginDiscord,
  rules,
  history,
}: {
  children?: React.ReactNode;
  bypass?: boolean;
  gate?: boolean;
  session:
    | Pick<
        NonNullable<Awaited<ReturnType<typeof getDiscordSession>>>,
        "display"
      >
    | undefined;
  loginAction?: () => Promise<void>;
  rules?: ReactNode;
  history?: ReactNode;
  userSubs?: Awaited<ReturnType<typeof getUserSubmissions>>;
}) {
  const [agreed, setAgreed] = useState(false);
  const [updated] = shared.state("updated");

  const ready = bypass || agreed || (!gate && updated && session);
  const actions = !ready && session && (
    <div className="grid gap-2">
      <RulesDialog
        rules={rules}
        onAccept={gate ? () => setAgreed(true) : undefined}
        onOpenChange={gate ? undefined : (open) => !open && setAgreed(true)}
      >
        <Button type="button">
          ดำเนินการต่อ <ArrowRight />
        </Button>
      </RulesDialog>

      <span className="text-xs text-gray-600">
        กำลังล็อกอินในฐานะ <b className="text-gray-300">{session.display}</b>{" "}
        <button
          className="cursor-pointer text-gray-400 underline hover:text-gray-300"
          onClick={loginAction}
          type="button"
        >
          สลับบัญชี?
        </button>
      </span>
      {(history || userSubs) && (
        <div className="mt-3">
          {history ?? (
            <SubmissionListModal subs={userSubs}>
              <Button variant="outline" size="sm">
                <List /> รายการคิว
              </Button>
            </SubmissionListModal>
          )}
        </div>
      )}
    </div>
  );
  if (gate) {
    return (
      <ServiceGate
        blocked={!!actions}
        icon={<BookAlert />}
        title="อ่านกฎก่อนลงคิว"
        description="กรุณาอ่านกฎและกดยอมรับก่อนกรอกข้อมูลลงคิว"
        action={actions}
      >
        {children}
      </ServiceGate>
    );
  }
  return (
    <>
      {actions && (
        <div className="flex flex-col gap-3 border-b pb-6">{actions}</div>
      )}
      <fieldset
        disabled={!ready}
        inert={!ready}
        className="flex min-w-0 flex-col gap-6 border-0 p-0 disabled:opacity-50"
      >
        {children}
      </fieldset>
    </>
  );
}

export function ServiceSelector({
  types,
  allDiscount,
  free,
}: Awaited<ReturnType<typeof getEndgameConfig>>) {
  const [selected, setSelected] = shared.state("rubgram.services");

  return (
    <div className="grid gap-2">
      <Label htmlFor="service">บริการ*</Label>
      <MultiSelect
        onValuesChange={(l) =>
          setSelected(l as unknown as Parameters<typeof setSelected>[0])
        }
      >
        <MultiSelectTrigger className="w-full">
          <MultiSelectValue placeholder="เลือกบริการที่ต้องการ" />
        </MultiSelectTrigger>
        <MultiSelectContent search={false}>
          <MultiSelectGroup>
            {types.map((t) => (
              <MultiSelectItem value={t.id} key={t.id}>
                {t.display}{" "}
                <Kbd>
                  {free > 0 ? (
                    <>
                      <span className="line-through opacity-50">{t.price}</span>{" "}
                      <span className="text-emerald-500">ฟรี</span>
                    </>
                  ) : (
                    <>
                      {t.price} <span className="opacity-50">บาท</span>
                    </>
                  )}
                </Kbd>
              </MultiSelectItem>
            ))}
          </MultiSelectGroup>
        </MultiSelectContent>
      </MultiSelect>
      <span className="-mt-1 text-xs text-muted-foreground">
        เลือกทั้ง {types.length} อย่าง ลดให้ {allDiscount} บาท
      </span>
      <select
        hidden
        id="service"
        name="service"
        multiple
        value={selected}
        onChange={() => {}}
      >
        {types.map((t) => (
          <option value={t.id} key={t.id} />
        ))}
      </select>
    </div>
  );
}

export function PriceEstimation() {
  const [selected] = shared.state("rubgram.services");
  const [label, setLabel] = useState("ทั้งหมด 0 บาท");

  useEffect(() => {
    if (selected) calcPrice(selected).then((p) => setLabel(`ทั้งหมด ${p} บาท`));
  });

  return <Kbd>{label}</Kbd>;
}

export function SlipUpload() {
  const ref = useRef<HTMLInputElement>(null);
  const [isSelected, setIsSelected] = useState(false);

  return (
    <>
      <Button
        className={cn("w-full", isSelected && "bg-emerald-600!")}
        size="sm"
        type="button"
        onClick={() => ref.current?.click()}
        variant="destructive"
      >
        {isSelected ? <Check /> : <ScrollText />} อัพโหลดสลิป
      </Button>
      <input
        ref={ref}
        type="file"
        name="slip"
        accept="image/*"
        required
        hidden
        onChange={() => setIsSelected(!!ref.current?.files?.length)}
      />
    </>
  );
}

export function DownloadButton() {
  return (
    <Button
      className="w-full"
      size="sm"
      type="button"
      onClick={() => {
        fetch("/assets/promptpay_full.jpg")
          .then((res) => res.blob())
          .then((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "qrcode.jpg";
            a.click();
            URL.revokeObjectURL(url);
          });
      }}
      variant="ghost"
    >
      <Download /> ดาวน์โหลด QR Code
    </Button>
  );
}

export function Countdown({
  time,
  render = String,
  refreshWhenOver = false,
}: {
  time: Date;
  render?: (time: string | null) => ReactNode;
  refreshWhenOver?: boolean;
}) {
  const [now, setNow] = useState(new Date());
  const router = useRouter();

  useEffect(() => {
    if (!refreshWhenOver) return;
    const wait = time.getTime() - Date.now();
    if (wait < 0) return;
    const timeout = setTimeout(() => router.refresh(), wait);
    return () => clearTimeout(timeout);
  }, [time, router, refreshWhenOver]);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);
  const diff = Math.max(0, time.getTime() - now.getTime());
  const minutes = Math.floor(diff / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return render(
    diff <= 0
      ? null
      : `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`,
  );
}

export function CancelButton({ sid }: { sid: string }) {
  const [loading, setLoading] = useState(false);
  const [, setServices] = shared.state("rubgram.services");

  return (
    <Button
      variant="destructive"
      onClick={() => {
        setLoading(true);
        posthog.capture("rubgram_cancelled", { sid });
        cancel(sid)
          .then((ok) => {
            if (ok) toast.success("คิวยกเลิกแล้ว");
            else toast.error("ไม่สามารถยกเลิกคิวได้ กรุณาตรวจสอบสถานะการชำระเงิน");
          })
          .finally(() => setLoading(false));
        setServices([]);
      }}
      disabled={loading}
    >
      {loading && <Spinner />}ใช่
    </Button>
  );
}

export function ClearCookie() {
  try {
    // biome-ignore lint/suspicious/noTsIgnore: typescript issue
    // @ts-ignore
    cookieStore.delete("rsid");
  } catch {
    console.warn("Cannot clear rubgram cookie");
  }
  return "";
}

export function SubmitAnotherButton() {
  const router = useRouter();
  return (
    <Button variant="outline" size="sm" onClick={() => router.push("?new")}>
      <Plus /> ลงคิวเพิ่ม
    </Button>
  );
}

export function SubmissionListModal({
  subs,
  entries,
  children,
}: {
  subs?: Awaited<ReturnType<typeof getUserSubmissions>>;
  entries?: {
    ticket: number;
    name: string;
    server: string;
    bannerLabel: string;
    status: "pending" | "completed" | "cancelled";
  }[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const serverLabels: Record<string, string> = {
    as: "Asia",
    eu: "Europe",
    us: "America",
    tw: "TW, HK, MO",
  };

  function select(id: string) {
    try {
      // biome-ignore lint/suspicious/noTsIgnore: typescript issue
      // @ts-ignore
      cookieStore.set("rsid", id);
    } catch {
      console.warn("Cannot set rubgram cookie");
    }
    router.refresh();
  }

  const rows =
    entries?.map((entry) => ({
      id: String(entry.ticket),
      name: entry.name,
      queue: entry.ticket,
      server: entry.server,
      services: [entry.bannerLabel],
      complete: entry.status === "completed",
      inactive: entry.status === "cancelled",
      label: { completed: "เสร็จแล้ว", cancelled: "ยกเลิกแล้ว", pending: "รอคิว" }[
        entry.status
      ],
      price: null,
    })) ??
    (subs ?? []).map((entry) => {
      const expired = !!entry.expires && new Date(entry.expires) <= new Date();
      return {
        ...entry,
        complete: entry.paid,
        inactive: expired,
        label: entry.paid ? "ชำระแล้ว" : expired ? "หมดเวลา" : "รอชำระ",
      };
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[80svh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>รายการคิวของฉัน</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {rows.length === 0 && (
            <p className="text-sm text-muted-foreground">ไม่มีรายการคิว</p>
          )}
          {rows.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                if (entries) {
                  router.push(`/gacha?ticket=${r.id}`);
                  setOpen(false);
                } else select(r.id);
              }}
              className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-left transition-colors hover:bg-accent"
            >
              <div className="flex size-12 shrink-0 items-center justify-center rounded bg-muted">
                {r.complete ? (
                  <Check className="size-5 text-green-500" />
                ) : r.inactive ? (
                  <Circle className="size-5 text-muted-foreground" />
                ) : (
                  <Clock className="size-5 text-yellow-500" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">
                    {r.queue}. {r.name}
                  </span>
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {r.services.join(", ")}
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="outline">{serverLabels[r.server]}</Badge>
                  {r.price !== null && (
                    <span className="font-medium">{r.price} ฿</span>
                  )}
                  {r.complete ? (
                    <span className="text-green-500">{r.label}</span>
                  ) : r.inactive ? (
                    <span className="text-muted-foreground">{r.label}</span>
                  ) : (
                    <span className="text-yellow-500">{r.label}</span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
