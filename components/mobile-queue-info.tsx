import { BookAlert, CircleDollarSign } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function MobileQueueInfo({
  count,
  limit,
  status,
}: {
  count: number;
  limit: number;
  status: ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs tabular-nums lg:hidden">
      <strong>{status}</strong>
      <span className="text-muted-foreground">
        {count} / {limit < 0 ? "∞" : limit} คิว
      </span>
    </div>
  );
}

export function MobileQueueActions({
  RulesDialog,
}: {
  RulesDialog: ComponentType<{ children: ReactNode }>;
}) {
  return (
    <div className="contents lg:hidden">
      <RulesDialog>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="อ่านกฎทั้งหมด"
          title="อ่านกฎทั้งหมด"
        >
          <BookAlert aria-hidden="true" />
        </Button>
      </RulesDialog>
      <Button asChild variant="outline" size="icon">
        <Link href="/donate" aria-label="โดเนทลัดคิว" title="โดเนทลัดคิว">
          <CircleDollarSign aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
