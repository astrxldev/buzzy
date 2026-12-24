"use client";

import { useMemo } from "react";
import { ComboBox } from "@/components/combobox";
import Image from "@/components/image";
import type { characters } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

export type CatalogCharacter = Pick<
  typeof characters.$inferSelect,
  "name" | "image" | "stars"
> & {
  aliases?: string[];
};

export function CharacterSelect({
  items,
  defaultValue,
  name = "character",
  placeholder = "ค้นหาตัวละคร",
}: {
  items: CatalogCharacter[];
  defaultValue?: string;
  name?: string;
  placeholder?: string;
}) {
  const data = useMemo(
    () =>
      items.map((item) => ({
        value: item.name,
        context: item.aliases,
        label: (
          <span className="flex min-w-0 items-center gap-2">
            <Image
              src={`/cdn/${item.image}`}
              alt=""
              width={32}
              height={32}
              className={cn(
                "size-8 shrink-0 rounded-md bg-linear-to-br from-black/40 to-transparent",
                item.stars === 5 ? "bg-[#c87c24]" : "bg-[#9470bb]",
              )}
            />
            <span className="truncate">{item.name}</span>
          </span>
        ),
      })),
    [items],
  );

  return (
    <ComboBox
      fuzzy
      type="button"
      aria-label={placeholder}
      name={name}
      id={name}
      placeholder={placeholder}
      emptyLabel="ไม่พบตัวละคร"
      data={data}
      defaultValue={defaultValue}
      className="h-11 w-full bg-transparent! hover:bg-accent!"
    />
  );
}
