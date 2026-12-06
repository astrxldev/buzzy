import type { ReactNode } from "react";
import {
  Sidebar,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

export function QueueAdminShell({
  sidebar,
  children,
  triggerClassName,
}: {
  sidebar: ReactNode;
  children: ReactNode;
  triggerClassName: string;
}) {
  return (
    <SidebarProvider>
      <Sidebar>{sidebar}</Sidebar>
      <SidebarInset className="bg-transparent">
        {children}
        <div
          className={cn(
            "absolute block opacity-50 hover:opacity-100 md:hidden",
            triggerClassName,
          )}
        >
          <SidebarTrigger />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
