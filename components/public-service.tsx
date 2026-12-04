import type { ReactNode } from "react";
import type { StaticImageData } from "next/image";
import Image from "next/image";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function PublicService({
  title,
  description,
  logo,
  aside,
  children,
}: {
  title: string;
  description: string;
  logo: StaticImageData;
  aside: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 py-4 md:py-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <Image
          src={logo}
          alt=""
          loading="eager"
          width={220}
          height={110}
          className="h-24 w-48 shrink-0 object-contain"
        />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <aside className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
          {aside}
        </aside>
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          {children}
        </div>
      </div>
    </div>
  );
}
export function ServiceInfo({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
        {children}
      </CardContent>
    </Card>
  );
}
