"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { cancelPayment, checkoutStatus } from "@/lib/astral-checkout-actions";
import { Button } from "./ui/button";

type Checkout = Awaited<ReturnType<typeof checkoutStatus>>;
export function AstralPayment({
  initial = null,
  start,
  price,
}: {
  initial?: Checkout;
  start?: () => Promise<Checkout>;
  price?: number;
}) {
  const router = useRouter();
  const [checkout, setCheckout] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const qr = useRef<HTMLDivElement>(null);
  const id = checkout?.id;
  const state = checkout?.state;
  useEffect(() => {
    if (!id || (state !== "open" && state !== "creating")) return;
    setNow(Date.now());
    let cancelled = false;
    const interval = setInterval(async () => {
      setNow(Date.now());
      const row = await checkoutStatus(id).catch(() => null);
      if (cancelled || !row) return;
      setCheckout(row);
      if (row.state === "paid" || row.state === "expired") router.refresh();
    }, 2500);
    return () => {
      cancelled = true;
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
  async function downloadQr() {
    const svg = qr.current?.querySelector("svg");
    if (!svg) return;
    const source = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml",
      }),
    );
    try {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, 512, 512);
      context.drawImage(image, 24, 24, 464, 464);
      const link = document.createElement("a");
      link.download = "promptpay.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      setError("ไม่สามารถดาวน์โหลด QR ได้");
    } finally {
      URL.revokeObjectURL(source);
    }
  }
  return (
    <div className="grid justify-items-start gap-3" aria-live="polite">
      {(!checkout || checkout.state === "failed") && start && (
        <Button type="button" disabled={busy} onClick={() => void run(start)}>
          สร้าง QR PromptPay {price !== undefined && `${price} บาท`}
        </Button>
      )}
      {checkout?.state === "open" && !expired && checkout.qr && (
        <>
          <div ref={qr} className="rounded bg-white p-3">
            <QRCode value={checkout.qr} size={224} />
          </div>
          <p>ยอดที่ต้องชำระ {checkout.amount} บาท</p>
          {now > 0 && (
            <p>
              เวลาที่เหลือ{" "}
              {Math.max(
                0,
                Math.ceil((Date.parse(checkout.expires) - now) / 1000),
              )}{" "}
              วินาที
            </p>
          )}
          <p>ระบบจะยืนยันอัตโนมัติเมื่อได้รับเงิน</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void downloadQr()}
          >
            ดาวน์โหลด QR
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!(await cancelPayment(checkout.id))) throw new Error();
                return checkoutStatus(checkout.id);
              })
            }
          >
            ยกเลิกรายการชำระเงิน
          </Button>
        </>
      )}
      {checkout?.state === "creating" && <p>กำลังตรวจสอบรายการชำระเงิน</p>}
      {checkout?.state === "open" && expired && (
        <p>หมดเวลาสแกน QR กำลังตรวจสอบสถานะ</p>
      )}
      {checkout?.state === "paid" && <p>ชำระเงินสำเร็จ</p>}
      {checkout?.state === "expired" && <p>หมดเวลาชำระเงิน</p>}
      {checkout?.state === "cancelled" && <p>ยกเลิกรายการชำระเงินแล้ว</p>}
      {checkout?.state === "failed" && <p>ไม่สามารถสร้างรายการชำระเงินได้</p>}
      {start &&
        (checkout?.state === "cancelled" || checkout?.state === "expired") && (
          <Button type="button" disabled={busy} onClick={() => void run(start)}>
            สร้าง QR ใหม่
          </Button>
        )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
