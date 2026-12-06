import { ErrorBoundary } from "next/dist/client/components/error-boundary";
import { ErrorModal } from "@/components/error";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { QueueAdminShell } from "@/components/queue-admin-shell";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar";
import { adminCheck } from "@/lib/auth";
import { primaryDb } from "@/lib/db";
import { gachaEntries, gachaSettings } from "@/lib/db/schema";
import {
  BulkDeleteButton,
  LimitManager,
  SubmissionList,
  Watcher,
} from "../../rubgram/admin/client";
import { QueueAdminToolbar } from "../../rubgram/admin/toolbar";
import {
  bulkCancelGacha,
  cancelGachaQueue,
  randomGachaEntry,
  setGachaLimit,
  toggleGachaLock,
  toggleGachaCheck,
} from "../actions";

export default async function GachaAdminLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  if (!(await adminCheck())) redirect("/login?next=%2Fgacha%2Fadmin");
  const [[settings], entries] = await Promise.all([
    primaryDb
      .select({ locked: gachaSettings.locked, limit: gachaSettings.limit })
      .from(gachaSettings)
      .where(eq(gachaSettings.id, true)),
    primaryDb
      .select({
        ticket: gachaEntries.ticket,
        name: gachaEntries.name,
        status: gachaEntries.status,
      })
      .from(gachaEntries)
      .orderBy(gachaEntries.ticket),
  ]);

  const pending = entries.filter(({ status }) => status === "pending").length;
  const limit = settings?.limit ?? -1;

  return (
    <QueueAdminShell
      triggerClassName="bottom-1 left-1"
      sidebar={
        <>
          <QueueAdminToolbar
            basePath="/gacha/admin"
            randomAction={randomGachaEntry}
            wipeAction={cancelGachaQueue}
            wipeDescription="ยกเลิกทุกรายการที่รอคิว รายการเดิมยังดูได้ในประวัติคิว"
          />
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>รับเปิดกาชา</SidebarGroupLabel>
              <SidebarMenu>
                <SubmissionList
                  basePath="/gacha/admin"
                  changeCheck={toggleGachaCheck}
                  subs={entries.map(({ ticket, name, status }) => ({
                    id: String(ticket),
                    name,
                    publicQueue: ticket,
                    checked: status === "completed",
                    paid: true,
                    deleted: status === "cancelled",
                  }))}
                />
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <BulkDeleteButton queue="gacha" deleteAction={bulkCancelGacha} />
            <SidebarGroup>
              <SidebarGroupLabel>การตั้งค่า</SidebarGroupLabel>
              <LimitManager
                config={{ locked: settings?.locked ?? true, limit, free: 0 }}
                length={pending}
                full={limit >= 0 && pending >= limit}
                showFreeSlots={false}
                setLimitAction={setGachaLimit}
                toggleLockAction={toggleGachaLock}
              />
            </SidebarGroup>
          </SidebarFooter>
        </>
      }
    >
      <ErrorBoundary errorComponent={ErrorModal}>{modal}</ErrorBoundary>
      {children}
      <Watcher queue="gacha" />
    </QueueAdminShell>
  );
}
