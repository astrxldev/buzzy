"use client";

import type { ComponentProps } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function QueueServerSelect({
  id,
  ...props
}: ComponentProps<typeof Select> & { id?: string }) {
  return (
    <Select {...props}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="เลือกเซิร์ฟเวอร์ที่คุณอยู่" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>เซิร์ฟเวอร์</SelectLabel>
          <SelectItem value="as">Asia</SelectItem>
          <SelectItem value="us">America</SelectItem>
          <SelectItem value="eu">Europe</SelectItem>
          <SelectItem value="tw">TW, HK, MO</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
