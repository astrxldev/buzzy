"use client";

import { Upload } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useFormContext } from "@/components/form";
import { Spinner } from "@/components/ui/spinner";

export function PageFileInput({
  onValueChange,
}: {
  onValueChange?: (value: File) => void;
}) {
  const { loading } = useFormContext();
  const fileInput = useRef<HTMLInputElement | null>(null);
  const submitButton = useRef<HTMLButtonElement | null>(null);
  const [value, setValue] = useState<File>();
  const updateFormValue = useEffectEvent((file: File) => onValueChange?.(file));
  useEffect(() => {
    if (!value) return;
    updateFormValue(value);
    const timeout = setTimeout(() => submitButton.current?.click(), 100);
    return () => clearTimeout(timeout);
  }, [value]);
  return (
    <section className="mx-auto flex min-h-[60svh] max-w-xl flex-col items-center justify-center gap-6 rounded-xl border bg-card p-6 text-center">
      <Upload className="size-10 text-primary" aria-hidden="true" />
      <h1 className="text-2xl font-bold">อัพโหลดสลิปโดเนท</h1>
      <p className="text-sm text-muted-foreground">
        เลือกภาพสลิปจากเครื่องนี้ ระบบจะส่งกลับไปยังหน้าโดเนทที่คุณเปิดไว้
      </p>
      {loading && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Spinner /> กำลังส่งสลิป หากเกิดข้อผิดพลาดให้เลือกไฟล์อีกครั้ง
        </p>
      )}
      <Button
        type="button"
        disabled={loading}
        variant="outline"
        onClick={() => fileInput.current?.click()}
      >
        <Upload />
        {value ? "เลือกสลิปอีกครั้ง" : "เลือกไฟล์สลิป"}
      </Button>
      <input
        accept="image/*"
        type="file"
        hidden
        aria-label="ไฟล์สลิป"
        ref={fileInput}
        onChange={() => {
          setValue(fileInput.current?.files?.[0]);
          if (fileInput.current) fileInput.current.value = "";
        }}
      />
      <button type="submit" ref={submitButton} className="sr-only">
        ส่งสลิป
      </button>
    </section>
  );
}
