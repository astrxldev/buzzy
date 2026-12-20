import { eq } from "drizzle-orm";
import { Wrench } from "lucide-react";
import { ErrorBoundary } from "next/dist/client/components/error-boundary";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorModal } from "@/components/error";
import { QueueAdminShell } from "@/components/queue-admin-shell";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { adminCheck } from "@/lib/auth";
import { primaryDb } from "@/lib/db";
import { repairSettings, repairTickets } from "@/lib/db/schema";
import {
  BulkDeleteButton,
  LimitManager,
  SubmissionList,
  Watcher,
} from "../../rubgram/admin/client";
import { QueueAdminToolbar } from "../../rubgram/admin/toolbar";
import {
  bulkCancelRepair,
  cancelRepairQueue,
  randomRepairTicket,
  setRepairFree,
  setRepairLimit,
  toggleRepairDone,
  toggleRepairLock,
} from "../actions";

export default async function RepairAdminLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  if (!(await adminCheck())) redirect("/login?next=%2Frepair%2Fadmin");
  const [[settings], tickets] = await Promise.all([
    primaryDb.select().from(repairSettings).where(eq(repairSettings.id, true)),
    primaryDb
      .select({
        id: repairTickets.id,
        ticket: repairTickets.ticket,
        name: repairTickets.name,
        status: repairTickets.status,
        paid: repairTickets.paid,
      })
      .from(repairTickets)
      .orderBy(repairTickets.ticket),
  ]);

  let waiting = 0;
  const submissions = tickets.map((t) => ({
    id: t.id,
    name: t.name,
    publicQueue: t.status === "pending" && t.paid ? ++waiting : t.ticket,
    checked: t.status === "done",
    paid: t.paid,
    deleted: t.status === "cancelled" || t.status === "expired",
  }));
  const limit = settings?.limit ?? -1;
  const pending = tickets.filter((t) => t.status === "pending").length;

  return (
    <QueueAdminShell
      triggerClassName="bottom-1 left-1"
      sidebar={
        <>
          <QueueAdminToolbar
            basePath="/repair/admin"
            randomAction={randomRepairTicket}
            wipeAction={cancelRepairQueue}
            wipeDescription="ยกเลิกทุกรายการที่รอคิว รายการเดิมยังดูได้ในประวัติ"
            showManual={false}
            showCalendar={false}
          />
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>ซ่อมไอดี</SidebarGroupLabel>
              <SidebarMenu>
                <SubmissionList
                  basePath="/repair/admin"
                  changeCheck={toggleRepairDone}
                  subs={submissions}
                />
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <BulkDeleteButton queue="repair" deleteAction={bulkCancelRepair} />
            <SidebarGroup>
              <SidebarGroupLabel>การตั้งค่า</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link href="/repair/admin/services">
                      <Wrench /> รายการบริการและราคา
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
              <LimitManager
                config={{
                  locked: settings?.locked ?? true,
                  limit,
                  free: settings?.free ?? 0,
                }}
                length={pending}
                full={limit >= 0 && pending >= limit}
                setLimitAction={setRepairLimit}
                setFreeAction={setRepairFree}
                toggleLockAction={toggleRepairLock}
              />
            </SidebarGroup>
          </SidebarFooter>
        </>
      }
    >
      <ErrorBoundary errorComponent={ErrorModal}>{modal}</ErrorBoundary>
      {children}
      <Watcher queue="repair" />
    </QueueAdminShell>
  );
}
