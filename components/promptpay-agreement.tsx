export function PromptPayAgreement() {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm leading-6">
      <input
        type="checkbox"
        required
        className="mt-1 size-4 shrink-0 cursor-pointer accent-primary"
      />
      <span>
        ฉันยอมรับการโอนเงินพร้อมสตางค์โดยจะ<strong>ไม่ปัดเศษ</strong>
      </span>
    </label>
  );
}
