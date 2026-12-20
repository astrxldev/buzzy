"use client";

import type { ComponentProps } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { SidebarMenuBadge } from "@/components/ui/sidebar";

export function QueueSubmissionCheckmark(
  props: ComponentProps<typeof Checkbox>,
) {
  return (
    <SidebarMenuBadge className="pointer-events-auto">
      <Checkbox className="mr-2" {...props} />
    </SidebarMenuBadge>
  );
}
