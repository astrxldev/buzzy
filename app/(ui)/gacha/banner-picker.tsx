"use client";

import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectGroup,
  MultiSelectItem,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/components/ui/multi-select";

export function GachaBannerPicker({
  banners,
  name = "banner",
  id,
  value,
  onValueChange,
}: {
  banners: { value: string; label: string }[];
  name?: string;
  id?: string;
  value?: string[] | string;
  onValueChange?: (values: string[]) => void;
}) {
  const selected =
    typeof value === "string" ? (value ? [value] : []) : (value ?? []);

  return (
    <>
      <MultiSelect values={selected} onValuesChange={onValueChange}>
        <MultiSelectTrigger id={id} className="w-full">
          <MultiSelectValue placeholder="เลือกตู้กาชา" overflowBehavior="cutoff" />
        </MultiSelectTrigger>
        <MultiSelectContent
          search={{ placeholder: "ค้นหาตู้กาชา", emptyMessage: "ไม่พบตู้กาชา" }}
        >
          <MultiSelectGroup>
            {banners.map(({ value, label }) => (
              <MultiSelectItem
                key={value}
                value={value}
                keywords={[label, value]}
              >
                {label}
              </MultiSelectItem>
            ))}
          </MultiSelectGroup>
        </MultiSelectContent>
      </MultiSelect>
      {selected.map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
    </>
  );
}
