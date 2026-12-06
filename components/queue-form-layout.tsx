import type { ReactNode } from "react";

export function QueueFormLayout({
  children,
  after,
}: {
  children: ReactNode;
  after?: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-2">
      {children}
      <span className="m-1 rounded-sm border p-1 text-xs">
        หากติดปัญหา โปรดแจ้งผ่านทาง
        <a
          href="https://discord.gg/HQwDXNhxuK"
          className="text-green-200 underline"
        >
          ช่องดิสคอร์ด
        </a>
      </span>
      {after}
    </div>
  );
}
