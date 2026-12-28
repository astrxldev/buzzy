import { Checkbox } from "@/components/ui/checkbox";

export function PromptPayAgreement() {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm leading-6">
      <Checkbox required className="mt-1 cursor-pointer" />
      <span>
        ฉันยอมรับการโอนเงินพร้อมสตางค์โดยจะ<strong>ไม่ปัดเศษ</strong>
      </span>
    </label>
  );
}
