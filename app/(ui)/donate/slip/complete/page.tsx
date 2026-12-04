import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SlipUploadComplete() {
  return (
    <section className="mx-auto flex min-h-[60svh] max-w-xl flex-col items-center justify-center gap-6 rounded-xl border bg-card p-6 text-center">
      <div className="rounded-full bg-primary/15 p-5">
        <Check className="size-10 text-primary" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold">อัพโหลดสลิปเรียบร้อย</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        กลับไปดำเนินการต่อที่หน้าโดเนทบนเครื่องเดิมได้เลย ปิดหน้านี้ได้
      </p>
      <Button variant="outline" asChild>
        <Link href="/">กลับหน้าหลัก</Link>
      </Button>
    </section>
  );
}
