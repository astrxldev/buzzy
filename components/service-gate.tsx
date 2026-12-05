import type { ReactNode } from "react";

export function ServiceGate({
  blocked,
  title,
  description,
  action,
  children,
}: {
  blocked: boolean;
  title: string;
  description: string;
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
          <section
            aria-label={title}
            className="flex w-full max-w-sm flex-col gap-4 bg-background/95 p-6 text-center"
          >
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
            {action}
          </section>
        </div>
      )}
    </div>
  );
}
