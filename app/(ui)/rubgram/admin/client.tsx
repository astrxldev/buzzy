"use client";

import { useProgress } from "@bprogress/next";
import { Calendar, Lock, Trash2, Unlock } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { QueueSubmissionCheckmark } from "@/components/queue-submission-checkmark";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { shared } from "@/lib/comms";
import { sse } from "@/lib/db/sse-endpoints";
import { cn } from "@/lib/utils";
import type { getEndgameConfig } from "../api";
import { bulkDelete, setFree, setLimit, toggleCheck, toggleLock } from "../api";

export function SidebarLink({
  submission,
  className,
  prefetch = true,
  href = `/rubgram/admin/${submission.id}`,
  checkDisabled = false,
  changeCheck = toggleCheck,
  onNavigate,
}: {
  submission: { id: string; name: string; checked: boolean; queue: number };
  className?: string;
  prefetch?: boolean;
  href?: string;
  checkDisabled?: boolean;
  changeCheck?: (id: string) => Promise<unknown>;
  onNavigate?: () => void;
}) {
  const { stop } = useProgress();
  const { id } = useParams();
  const [checked, setChecked] = useState(submission.checked);

  useEffect(() => {
    setChecked(submission.checked);
  }, [submission.checked]);

  return (
    <Link
      href={href}
      className={cn(
        className,
        id === submission.id && "bg-accent text-accent-foreground",
      )}
      prefetch={prefetch}
      onClick={(ev) => {
        if (ev.target instanceof Element && ev.target.closest("button")) {
          ev.preventDefault();
        } else {
          onNavigate?.();
        }
      }}
    >
      {submission.checked ? <div className="px-1" /> : `${submission.queue}. `}
      {submission.name}
      <QueueSubmissionCheckmark
        aria-label={`ทำเครื่องหมายคิว ${submission.queue} ${submission.name}`}
        checked={checked}
        disabled={checkDisabled}
        onCheckedChange={async (value) => {
          setChecked(value === true);
          try {
            await changeCheck(submission.id);
          } catch {
            setChecked(submission.checked);
            toast.error("บันทึกสถานะคิวไม่สำเร็จ");
          } finally {
            stop();
          }
        }}
      />
    </Link>
  );
}

export function LimitManager({
  config,
  length,
  setLimitAction = setLimit,
  setFreeAction = setFree,
  toggleLockAction = toggleLock,
  showFreeSlots = true,
  full = config.limit >= 0 && length > config.limit,
  ...props
}: React.ComponentProps<typeof SidebarMenu> & {
  config: Pick<
    Awaited<ReturnType<typeof getEndgameConfig>>,
    "locked" | "limit" | "free"
  >;
  setLimitAction?: (limit: number) => Promise<unknown>;
  setFreeAction?: (free: number) => Promise<unknown>;
  toggleLockAction?: () => Promise<unknown>;
  showFreeSlots?: boolean;
  full?: boolean;
  length: number;
}) {
  const [dialog, setDialog] = useState<1 | 2 | null>(null);
  return (
    <SidebarMenu {...props}>
      <SidebarMenuItem>
        <Dialog
          open={dialog !== null}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton>
                <Tooltip>
                  {config.locked ? (
                    <>
                      <TooltipTrigger asChild>
                        <Lock className="text-red-500" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>ปิดรับ</p>
                      </TooltipContent>
                    </>
                  ) : full ? (
                    <>
                      <TooltipTrigger asChild>
                        <Lock className="text-orange-400" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>เต็มแล้ว</p>
                      </TooltipContent>
                    </>
                  ) : (
                    <>
                      <TooltipTrigger asChild>
                        <Unlock className="text-sky-400" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>เปิดรับ</p>
                      </TooltipContent>
                    </>
                  )}
                </Tooltip>{" "}
                จำนวน
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end">
              <DropdownMenuItem onSelect={() => setDialog(1)}>
                <span>ตั้งจำกัดคิว</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  try {
                    await toggleLockAction();
                    toast.success("บันทึกการเปลี่ยนแปลงแล้ว");
                  } catch {
                    toast.error("บันทึกสถานะคิวไม่สำเร็จ");
                  }
                }}
              >
                <span>{config.locked ? "เปิดรับ" : "ปิดรับ"}</span>
              </DropdownMenuItem>
              {showFreeSlots && (
                <DropdownMenuItem onSelect={() => setDialog(2)}>
                  <span>ตั้งจำนวนคิวฟรี</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {dialog === 1 ? (
            <DialogContent>
              <DialogHeader>
                <DialogTitle>ตั้งจำกัดคิว</DialogTitle>
              </DialogHeader>
              <form
                id="limit-form"
                action={async (data: FormData) => {
                  const raw = data.get("limit");
                  try {
                    await setLimitAction(
                      showFreeSlots
                        ? Number(raw) || -1
                        : raw === ""
                          ? -1
                          : Number(raw),
                    );
                    setDialog(null);
                    toast.success("บันทึกการเปลี่ยนแปลงแล้ว");
                  } catch {
                    toast.error("บันทึกจำนวนคิวไม่สำเร็จ");
                  }
                }}
              >
                <Input
                  id="limit"
                  name="limit"
                  type="number"
                  placeholder="ไม่จำกัด"
                  defaultValue={config.limit >= 0 ? config.limit : ""}
                  autoFocus
                />
              </form>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">ยกเลิก</Button>
                </DialogClose>
                <Button type="submit" form="limit-form">
                  บันทึกการเปลี่ยนแปลง
                </Button>
              </DialogFooter>
            </DialogContent>
          ) : dialog === 2 ? (
            <DialogContent>
              <DialogHeader>
                <DialogTitle>ตั้งจำนวนคิวฟรี</DialogTitle>
              </DialogHeader>
              <form
                id="free-form"
                action={async (data: FormData) => {
                  await setFreeAction(Number(data.get("free")) || 0);
                  toast.success("บันทึกการเปลี่ยนแปลงแล้ว");
                }}
              >
                <Input
                  id="free"
                  name="free"
                  type="number"
                  placeholder="ไม่ฟรีเลย"
                  defaultValue={config.free >= 0 ? config.free : ""}
                  autoFocus
                />
              </form>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">ยกเลิก</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button type="submit" form="free-form">
                    บันทึกการเปลี่ยนแปลง
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          ) : null}
        </Dialog>
        <SidebarMenuBadge>
          {length}
          {config.limit >= 0 ? `/${config.limit}` : ""}
          {showFreeSlots && config.free > 0 ? ` (เหลือคิวฟรี ${config.free})` : ""}
        </SidebarMenuBadge>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function SubmissionList({
  subs,
  basePath = "/rubgram/admin",
  changeCheck = toggleCheck,
}: {
  basePath?: "/rubgram/admin" | "/gacha/admin" | "/repair/admin";
  changeCheck?: (id: string) => Promise<unknown>;
  subs: {
    id: string;
    name: string;
    checked: boolean;
    publicQueue: number;
    paid: boolean;
    deleted: boolean;
  }[];
}) {
  const [query, setQuery] = useState("");
  const [debug] = shared.state("debug");
  const [selIds, setSelIds] = shared.state(
    basePath === "/gacha/admin"
      ? "gacha.sel_id"
      : basePath === "/repair/admin"
        ? "repair.sel_id"
        : "rubgram.sel_id",
  );
  const { setOpenMobile } = useSidebar();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void debug;
    // Scrolls to the dummy div whenever 'items' changes
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [debug]);

  return (
    <>
      <Input
        placeholder="ค้นหา..."
        aria-label="ค้นหาคิว"
        type="search"
        onChange={(ev) => setQuery(ev.target.value.toLowerCase())}
      />
      {subs
        .filter(
          (s) =>
            (debug || (s.paid && !s.deleted)) &&
            (s.publicQueue + s.name).toLowerCase().includes(query),
        )
        .map((s) =>
          debug ? (
            <div key={s.id} className="flex items-center gap-0">
              <Checkbox
                className="mx-1 shrink-0"
                checked={selIds?.includes(s.id) ?? false}
                onCheckedChange={(ch) =>
                  setSelIds((prev) =>
                    ch
                      ? [...(prev || []), s.id]
                      : (prev || []).filter((i) => i !== s.id),
                  )
                }
              />
              <SidebarMenuButton
                asChild
                className={cn(
                  ((debug && !s.paid) || s.deleted) && "opacity-50",
                )}
              >
                <SidebarLink
                  submission={{ ...s, queue: s.publicQueue }}
                  href={`${basePath}/${s.id}`}
                  changeCheck={changeCheck}
                  onNavigate={() => setOpenMobile(false)}
                  checkDisabled={basePath !== "/rubgram/admin" && s.deleted}
                  prefetch={!s.deleted}
                />
              </SidebarMenuButton>
            </div>
          ) : (
            <SidebarMenuButton
              key={s.id}
              asChild
              className={cn(((debug && !s.paid) || s.deleted) && "opacity-50")}
            >
              <SidebarLink
                submission={{ ...s, queue: s.publicQueue }}
                href={`${basePath}/${s.id}`}
                changeCheck={changeCheck}
                onNavigate={() => setOpenMobile(false)}
                checkDisabled={basePath !== "/rubgram/admin" && s.deleted}
                prefetch={!s.deleted}
              />
            </SidebarMenuButton>
          ),
        )}
      <div ref={bottomRef} />
    </>
  );
}

export function BulkDeleteButton({
  queue = "rubgram",
  deleteAction = bulkDelete,
}: {
  queue?: "rubgram" | "gacha" | "repair";
  deleteAction?: (ids: string[]) => Promise<unknown>;
} = {}) {
  const [selIds, setSelIds] = shared.state(
    queue === "gacha"
      ? "gacha.sel_id"
      : queue === "repair"
        ? "repair.sel_id"
        : "rubgram.sel_id",
  );
  const [loading, setLoading] = useState(false);

  if (!selIds?.length) return null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Button
          variant="destructive"
          size="sm"
          className="w-full"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              await deleteAction(selIds);
              setSelIds([]);
              toast.success(`ลบ ${selIds.length} รายการแล้ว`);
            } catch (e) {
              toast.error(`${e}`);
            }
            setLoading(false);
          }}
        >
          {loading ? "กำลังลบ..." : <Trash2 />}
          ลบ {selIds.length} รายการ
        </Button>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function Watcher({
  queue = "rubgram",
}: {
  queue?: "rubgram" | "gacha" | "repair";
} = {}) {
  const router = useRouter();
  const count = useRef<number | undefined>(undefined);
  // Reload after connection restored
  shared.signal("sync", () => router.refresh());

  useEffect(() => {
    const refresh = () => router.refresh();
    const { clean } =
      queue === "gacha"
        ? sse.gacha.sub("update", refresh)
        : queue === "repair"
          ? sse.repair.sub("update", refresh)
          : sse.rubgram.sub("update", refresh);
    if (queue !== "rubgram") return clean;
    const interval = setInterval(() => {
      fetch("/api/rubgram/count")
        .then((r) => r.json())
        .then((r) => {
          if (typeof count.current === "undefined") count.current = r;
          if (count.current !== r) router.refresh();
          count.current = r;
        })
        .catch((e) => console.error("Fetching rubgram count failed", e));
    }, 60000);
    return () => {
      clean();
      clearInterval(interval);
    };
  }, [router, queue]);

  return <div></div>;
}

export function CalendarButton({
  href = "/rubgram/admin/calendar",
}: {
  href?: string;
} = {}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" asChild>
          <Link href={href} aria-label="ปฏิทินคิว">
            <Calendar size={24} className="size-6" />
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>ปฏิทินคิว</p>
      </TooltipContent>
    </Tooltip>
  );
}
