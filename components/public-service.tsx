import { ListX, LockKeyhole } from "lucide-react";
import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import Image from "@/components/image";
import { ServiceGate } from "@/components/service-gate";

export function PublicService({
  title,
  description,
  logo,
  aside,
  contentFirst = false,
  desktopAsideOnly = false,
  children,
}: {
  title: string;
  description: string;
  logo: StaticImageData;
  aside: ReactNode;
  contentFirst?: boolean;
  desktopAsideOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 lg:gap-6 lg:py-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        <Image
          src={logo}
          alt=""
          loading="eager"
          width={220}
          height={110}
          className="hidden h-24 w-48 shrink-0 object-contain md:block"
        />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {contentFirst && (
          <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
            {children}
          </div>
        )}
        <aside
          className={`${desktopAsideOnly ? "hidden lg:flex" : "flex"} min-w-0 flex-col gap-8 lg:col-start-2 lg:row-start-1`}
        >
          {aside}
        </aside>
        {!contentFirst && (
          <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
export function ServiceInfo({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    // <div className="flex min-w-0 flex-col gap-3 border-t pt-6">
    <div className="flex min-w-0 flex-col gap-3 pt-6">
      <h2 className="flex items-center gap-2 text-base font-semibold leading-none">
        {title}
        <span className="mt-1 h-px flex-1 bg-border" aria-hidden="true" />
      </h2>
      <div className="min-w-0 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
  );
}

export function QueueAvailability({
  closed,
  full,
  children,
}: {
  closed: boolean;
  full: boolean;
  children: ReactNode;
}) {
  return (
    <ServiceGate
      blocked={closed}
      icon={full ? <ListX /> : <LockKeyhole />}
      title={full ? "คิวเต็มแล้ว" : "ปิดรับแล้ว"}
      description="ยังไม่สามารถลงคิวเพิ่มได้ กรุณารอเปิดรับคิวอีกครั้ง"
    >
      {children}
    </ServiceGate>
  );
}
