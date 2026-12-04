import type { SQL } from "drizzle-orm";
import { asc, desc, max, ne, sql, sum } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { donations } from "@/lib/db/schema";
import { fileToDataUrl } from "@/lib/utils";
import { Podium } from "./podium";
import { TopDonateTable } from "./table";

type NumberString = `${number}`;
type NumberLike = number | NumberString;

export const metadata: Metadata = {
  title: "โดเนทขึ้นจอ",
  description: "ท็อป 10 อันดับคนโดเนท",
};

export default function Page() {
  return (
    <div className="flex flex-col gap-6 py-4 md:py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">อันดับผู้สนับสนุน</h1>
          <p className="text-sm text-muted-foreground">
            ขอบคุณผู้สนับสนุนช่องเกนชินไม่ใช่เกมมือถือ
          </p>
        </div>
        <Button asChild>
          <Link href="/donate">ส่งโดเนท</Link>
        </Button>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4">
        <div className="mt-6 flex items-end justify-center gap-4">
          <Skeleton className="h-36 min-w-0 flex-1 rounded-xl sm:max-w-36" />
          <Skeleton className="h-48 min-w-0 flex-1 rounded-xl sm:max-w-36" />
          <Skeleton className="h-32 min-w-0 flex-1 rounded-xl sm:max-w-36" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function Content() {
  const list = await db
    .select({
      i: sql<NumberLike>`ROW_NUMBER() OVER
        (ORDER BY ${desc(sum(donations.amount))}, ${asc(max(donations.id))})`,
      name: donations.name,
      amount: sum(donations.amount) as unknown as SQL<number>,
    })
    .from(donations)
    .where(ne(donations.name, "Anonymous"))
    .offset(3)
    .limit(7)
    .groupBy(donations.name)
    .orderBy(desc(sum(donations.amount)), asc(max(donations.id)));

  const podium = await db
    .select({
      name: donations.name,
      amount: sum(donations.amount).as("amount"),
      image: sql<Buffer | null>`
      (
        array_agg(${donations.image}
          ORDER BY ${donations.id} DESC
        )
      )[1]
    `,
    })
    .from(donations)
    .where(ne(donations.name, "Anonymous"))
    .groupBy(donations.name)
    .orderBy(desc(sum(donations.amount)), asc(max(donations.id)))
    .limit(3)
    .then((r) =>
      Promise.all(
        r.map(async (d) => ({
          ...d,
          image: d.image
            ? await fileToDataUrl(new File([Buffer.from(d.image)], "image.jpg"))
            : undefined,
        })),
      ),
    );

  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {podium.length ? (
          <Podium data={podium} />
        ) : (
          <p className="rounded-lg border bg-card p-8 text-center text-muted-foreground">
            ยังไม่มีรายการผู้สนับสนุน
          </p>
        )}
        <TopDonateTable data={list} />
      </div>
    </div>
  );
}

export const dynamic = "force-dynamic";
