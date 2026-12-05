import type { ReactNode } from "react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function ServiceGate({
  blocked,
  title,
  description,
  icon,
  action,
  children,
}: {
  blocked: boolean;
  title: string;
  description: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-[60svh] min-w-0">
      <div
        inert={blocked}
        aria-hidden={blocked ? true : undefined}
        className={blocked ? "pointer-events-none select-none blur-sm" : undefined}
      >
        {children}
      </div>
      {blocked && (
        <div className="absolute inset-0 flex items-center justify-center px-4">
          <Empty
            aria-label={title}
            className="max-w-sm bg-background/95"
          >
            <EmptyHeader>
              {icon && (
                <EmptyMedia variant="icon" aria-hidden="true">
                  {icon}
                </EmptyMedia>
              )}
              <EmptyTitle role="heading" aria-level={2}>
                {title}
              </EmptyTitle>
              <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            {action && <EmptyContent>{action}</EmptyContent>}
          </Empty>
        </div>
      )}
    </div>
  );
}
