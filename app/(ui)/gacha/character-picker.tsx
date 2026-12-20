"use client";

import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectGroup,
  MultiSelectItem,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/components/ui/multi-select";

export function GachaCharacterPicker({
  options,
  name = "character",
  id,
  value,
  onValueChange,
}: {
  options: { value: string; label: string }[];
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
        <MultiSelectTrigger
          id={id}
          className="w-full bg-transparent! hover:bg-accent!"
        >
          <MultiSelectValue
            placeholder="เลือกตัวละคร"
            overflowBehavior="cutoff"
          />
        </MultiSelectTrigger>
        <MultiSelectContent
          search={{ placeholder: "ค้นหาตัวละคร", emptyMessage: "ไม่พบตัวละคร" }}
        >
          <MultiSelectGroup>
            {options.map(({ value, label }) => (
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
