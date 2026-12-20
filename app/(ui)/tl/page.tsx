import { and, eq, getTableColumns, not, sql } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "@/components/image";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { tierlistTypes, tierlistVersions } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "จัดเทียร์ลิสต์",
  description: "ระบบจัดเทียร์ลิสต์ตัวละครของคอนเทนต์เอนเกม",
};

export default async function TierlistSelectionPage() {
  const vers = await db
    .select({
      ...getTableColumns(tierlistTypes),
      versions: sql<(typeof tierlistVersions.$inferSelect)[]>`
      COALESCE(
        json_agg(
          json_build_object(
            'id', ${tierlistVersions.id},
            'name', ${tierlistVersions.name},
            'image', ${tierlistVersions.image}
          ) ORDER BY ${tierlistVersions.order} DESC)
        FILTER (WHERE ${tierlistVersions.id} IS NOT NULL),
        '[]'
      )
    `.as("versions"),
    })
    .from(tierlistTypes)
    .leftJoin(
      tierlistVersions,
      and(
        eq(tierlistVersions.type, tierlistTypes.id),
        not(tierlistVersions.hidden),
      ),
    )
    .groupBy(tierlistTypes.id)
    .orderBy(tierlistTypes.id);

  return (
    <div className="flex min-w-0 flex-col gap-6 py-2">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold md:text-3xl">จัดเทียร์ลิสต์</h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          ระบบจัดเทียร์ลิสต์ตัวละครของคอนเทนต์เอนเกม เลือกโหมดและเวอร์ชันเพื่อเริ่มจัด
        </p>
      </header>
      {vers.map((t) => (
        <div className="flex min-w-0 flex-col gap-3" key={t.id}>
          <Link href={`/tl/${t.id}`} className="w-fit text-2xl font-bold">
            <div>
              {t.name}
              <span className="ml-2 text-sm text-muted-foreground">
                {t.mode}
              </span>
            </div>
          </Link>
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {t.versions.slice(0, 8).map((e, index) => (
              <Link
                href={`/tl/${t.id}/${e.id}`}
                key={e.id}
                className={cn(
                  "min-w-0",
                  index < (t.versions.length > 4 ? 3 : 4) ? "block" : "hidden",
                  index < (t.versions.length > 6 ? 5 : 6)
                    ? "sm:block"
                    : "sm:hidden",
                  index < (t.versions.length > 8 ? 7 : 8)
                    ? "lg:block"
                    : "lg:hidden",
                )}
              >
                {e.image ? (
                  <div className="relative aspect-video w-full rounded-sm border">
                    <Image
                      src={`/cdn/${e.image}`}
                      alt={e.name}
                      fill
                      className="rounded-sm border bg-primary object-cover"
                    />
                    <div className="absolute bottom-0 w-full truncate rounded-b-sm bg-black/50 px-2 py-1 text-center">
                      {e.name}
                    </div>
                  </div>
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center rounded-sm border bg-[#1118] px-2 text-xl font-bold backdrop-blur-xl">
                    <span className="truncate">{e.name}</span>
                  </div>
                )}
              </Link>
            ))}
            {t.versions.length > 4 && (
              <Button
                asChild
                variant="outline"
                className={cn(
                  "aspect-video h-auto w-full min-w-0 rounded-sm",
                  t.versions.length > 8
                    ? "flex"
                    : t.versions.length > 6
                      ? "flex lg:hidden"
                      : "flex sm:hidden",
                )}
              >
                <Link href={`/tl/${t.id}`}>
                  ดูเพิ่มเติม <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export const dynamic = "force-dynamic";
