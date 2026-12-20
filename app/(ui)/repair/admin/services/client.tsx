"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteRepairService, saveRepairService } from "../../actions";

type Service = { id: string; label: string; hourlyPrice: number };

export function ServicesEditor({ services }: { services: Service[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(job: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await job();
      toast.success(done);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `${e}`);
    }
    setBusy(false);
  }

  return (
    <div className="flex max-w-xl flex-col gap-4">
      {services.length === 0 && (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">
          ยังไม่มีบริการ เพิ่มรายการแรกด้านล่าง
        </p>
      )}
      {services.map((s) => (
        <form
          key={s.id}
          className="flex flex-wrap items-end gap-2 rounded-md border p-3"
          action={(data) => run(() => saveRepairService(data), "บันทึกแล้ว")}
        >
          <input type="hidden" name="id" value={s.id} />
          <div className="grid grow gap-1">
            <Label htmlFor={`label-${s.id}`}>{s.id}</Label>
            <Input
              id={`label-${s.id}`}
              name="label"
              defaultValue={s.label}
              maxLength={80}
              required
            />
          </div>
          <div className="grid w-28 gap-1">
            <Label htmlFor={`price-${s.id}`}>บาท/ชม.</Label>
            <Input
              id={`price-${s.id}`}
              name="hourlyPrice"
              type="number"
              min={0}
              step={1}
              defaultValue={s.hourlyPrice}
              required
            />
          </div>
          <Button type="submit" size="sm" disabled={busy}>
            บันทึก
          </Button>
          <Button
            type="button"
            size="icon"
            variant="destructive"
            aria-label={`ลบ ${s.id}`}
            disabled={busy}
            onClick={() => run(() => deleteRepairService(s.id), "ลบบริการแล้ว")}
          >
            <Trash2 />
          </Button>
        </form>
      ))}
      <form
        className="flex flex-wrap items-end gap-2 rounded-md border border-dashed p-3"
        action={(data) => run(() => saveRepairService(data), "เพิ่มบริการแล้ว")}
      >
        <div className="grid w-32 gap-1">
          <Label htmlFor="new-id">รหัส</Label>
          <Input id="new-id" name="id" placeholder="farm-hours" required />
        </div>
        <div className="grid grow gap-1">
          <Label htmlFor="new-label">ชื่อบริการ</Label>
          <Input id="new-label" name="label" maxLength={80} required />
        </div>
        <div className="grid w-28 gap-1">
          <Label htmlFor="new-price">บาท/ชม.</Label>
          <Input
            id="new-price"
            name="hourlyPrice"
            type="number"
            min={0}
            step={1}
            required
          />
        </div>
        <Button type="submit" disabled={busy}>
          <Plus /> เพิ่ม
        </Button>
      </form>
    </div>
  );
}
