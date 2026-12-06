import { sql } from "drizzle-orm";
import { ErrorBoundary } from "next/dist/client/components/error-boundary";
import { redirect } from "next/navigation";
import { ErrorModal } from "@/components/error";
import { QueueAdminShell } from "@/components/queue-admin-shell";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar";
import { adminCheck } from "@/lib/auth";
import { db } from "@/lib/db";
import { endgameSubmissions } from "@/lib/db/schema";
import { getEndgameConfig, random, wipe } from "../api";
import {
  BulkDeleteButton,
  LimitManager,
  SubmissionList,
  Watcher,
} from "./client";

import { QueueAdminToolbar } from "./toolbar";

export default async function AdminLayout({
  modal,
  children,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  if (!(await adminCheck()))
    redirect(`/login?next=${encodeURIComponent("/rubgram/admin")}`);
  const subs = await db
    .select({
      id: endgameSubmissions.id,
      name: endgameSubmissions.name,
      checked: endgameSubmissions.checked,
      publicQueue: sql<number>`
        ${endgameSubmissions.queue} - (
          select count(*)::int
          from ${endgameSubmissions} e2
          where (e2.checked and e2.queue < endgame.submissions.queue)
             or e2.deleted
        )
      `,
      paid: endgameSubmissions.paid,
      deleted: endgameSubmissions.deleted,
    })
    .from(endgameSubmissions)
    .orderBy(endgameSubmissions.deleted, endgameSubmissions.id);
  const config = await getEndgameConfig();
  return (
    <QueueAdminShell
      triggerClassName="bottom-1 left-1"
      sidebar={
        <>
          <QueueAdminToolbar
            basePath="/rubgram/admin"
            randomAction={random}
            wipeAction={wipe}
            wipeDescription="การกระทำนี้ไม่สามารถย้อนกลับได้ เราจะลบบัญชีของท่านออกจากระบบ"
          />
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>รับกรรมแทนทางบ้าน</SidebarGroupLabel>
              <SidebarMenu>
                <SubmissionList subs={subs} />
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <BulkDeleteButton />
            <SidebarGroup>
              <SidebarGroupLabel>การตั้งค่า</SidebarGroupLabel>
              <LimitManager
                config={config}
                length={subs.reduce(
                  (c, s) => c + (s.paid && !s.deleted ? 1 : 0),
                  0,
                )}
              />
            </SidebarGroup>
          </SidebarFooter>
        </>
      }
    >
      <ErrorBoundary errorComponent={ErrorModal}>{modal}</ErrorBoundary>
      {children}
      <Watcher />
    </QueueAdminShell>
  );
}
