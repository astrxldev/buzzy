"use client";

import NextImage from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Clock3,
  QrCode,
  CheckCircle2,
  TriangleAlert,
  LoaderCircle,
} from "lucide-react";
import QRCode from "react-qr-code";
import { cancelPayment, checkoutStatus } from "@/lib/astral-checkout-actions";
import { Button } from "./ui/button";

type Checkout = Awaited<ReturnType<typeof checkoutStatus>>;
export function AstralPayment({
  initial = null,
  cancelHref,
  cancelControl,
  start,
  price,
}: {
  initial?: Checkout;
  cancelHref?: string;
  cancelControl?: React.ReactNode;
  start?: () => Promise<Checkout>;
  price?: number;
}) {
  const router = useRouter();
  const [checkout, setCheckout] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const id = checkout?.id;
  const state = checkout?.state;
  useEffect(() => {
    if (!id || (state !== "open" && state !== "creating")) return;
    setNow(Date.now());
    let cancelled = false;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    let polling = false;
    const interval = setInterval(async () => {
      if (polling) return;
      polling = true;
      const row = await checkoutStatus(id).catch(() => null);
      polling = false;
      if (cancelled) return;
      if (!row) {
        setError("ตรวจสอบสถานะไม่ได้ กรุณารีเฟรชหน้าเว็บก่อนโอนอีกครั้ง");
        return;
      }
      setCheckout(row);
      if (
        row.state === "paid" ||
        row.state === "expired" ||
        row.state === "cancelled" ||
        row.state === "failed"
      )
        router.refresh();
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearInterval(interval);
    };
  }, [id, state, router]);
  const expired = checkout && now >= Date.parse(checkout.expires);
  async function run(action: () => Promise<Checkout>) {
    setBusy(true);
    setError("");
    try {
      const row = await action();
      if (!row) throw new Error();
      setCheckout(row);
      setNow(Date.now());
    } catch {
      setError("ไม่สามารถดำเนินการชำระเงินได้ กรุณาตรวจสอบแล้วลองใหม่");
    } finally {
      setBusy(false);
    }
  }
  const seconds =
    checkout && now
      ? Math.max(0, Math.ceil((Date.parse(checkout.expires) - now) / 1000))
      : 0;
  const waiting = state === "creating" || (state === "open" && expired);
  const paid = state === "paid";
  const failed = state === "failed";
  const Icon = waiting
    ? LoaderCircle
    : paid
      ? CheckCircle2
      : failed
        ? TriangleAlert
        : Clock3;
  return (
    <section className="w-full max-w-md space-y-3">
      {checkout?.state === "open" && !expired && checkout.qr ? (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between bg-[#113762] px-5 py-3 text-white">
            <NextImage
              src="/logos/promptpay.webp"
              alt="PromptPay"
              width={108}
              height={36}
              unoptimized
              className="box-content rounded bg-white p-1"
            />
            <span className="flex items-center gap-2 tabular-nums" role="timer">
              <Clock3 size={16} />
              {now
                ? String(Math.floor(seconds / 60)).padStart(2, "0") +
                  ":" +
                  String(seconds % 60).padStart(2, "0")
                : "--:--"}
            </span>
          </div>
          <div className="grid justify-items-center gap-3 p-4 text-center sm:p-6">
            <div>
              <p className="text-sm text-muted-foreground">ยอดที่ต้องโอน</p>
              <p className="text-4xl font-bold tabular-nums">
                {checkout.amount} <span className="text-lg">บาท</span>
              </p>
            </div>
            <div
              className="w-full max-w-[272px] rounded-xl border bg-white p-6"
            >
              <QRCode
                value={checkout.qr}
                size={224}
                style={{ width: "100%", height: "auto" }}
              />
            </div>
            <p className="text-sm">
              ชื่อผู้รับ <strong>นาย พัชรพล พลพันธุ์</strong>
            </p>
            <p className="text-sm leading-relaxed">
              สแกนแล้วโอนให้ตรงยอดรวมสตางค์
              <br />
              <span className="text-muted-foreground">
                ระบบยืนยันอัตโนมัติ ไม่ต้องส่งสลิป
              </span>
            </p>
            {cancelControl ?? (
              <Button
                type="button"
                variant="ghost"
                className="w-full text-muted-foreground"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (!(await cancelPayment(checkout.id))) throw Error();
                    if (cancelHref) {
                      router.replace(cancelHref);
                      return { ...checkout, state: "cancelled", qr: null };
                    }
                    return checkoutStatus(checkout.id);
                  })
                }
              >
                ยกเลิกรายการ
              </Button>
            )}
          </div>
        </div>
      ) : (
        checkout && (
          <div
            role="status"
            className="grid justify-items-center gap-3 rounded-2xl border bg-card px-5 py-9 text-center"
          >
            <Icon
              size={40}
              className={
                waiting
                  ? "animate-spin text-muted-foreground"
                  : paid
                    ? "text-emerald-500"
                    : failed
                      ? "text-amber-500"
                      : "text-muted-foreground"
              }
            />
            <h2 className="text-lg font-semibold">
              {waiting
                ? "กำลังตรวจสอบรายการ"
                : paid
                  ? "ชำระเงินสำเร็จ"
                  : failed
                    ? "สร้าง QR ไม่สำเร็จ"
                    : state === "expired"
                      ? "QR หมดอายุแล้ว"
                      : "ยกเลิกรายการแล้ว"}
            </h2>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              {waiting
                ? "รอสักครู่ หากโอนแล้วไม่ต้องโอนซ้ำ"
                : paid
                  ? "ระบบยืนยันยอดเรียบร้อยแล้ว"
                  : failed
                    ? "ยังไม่มี QR สำหรับรายการนี้ กรุณาลองสร้างรายการใหม่อีกครั้ง"
                    : "กรุณาอย่าโอนด้วย QR เดิม"}
            </p>
          </div>
        )
      )}
      {start &&
        (!checkout ||
          failed ||
          state === "cancelled" ||
          state === "expired") && (
          <Button
            type="button"
            className="h-11 w-full"
            disabled={busy}
            onClick={() => void run(start)}
          >
            <QrCode />
            {busy
              ? "กำลังสร้าง QR"
              : checkout
                ? "สร้าง QR ใหม่"
                : "สร้าง QR PromptPay " + price + " บาท"}
          </Button>
        )}
      {state !== "open" && !paid && cancelControl}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
