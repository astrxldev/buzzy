import type { Metadata } from "next";
import Link from "next/link";
import DonateLogo from "#/logos/donate.webp";
import { PublicService, ServiceInfo } from "@/components/public-service";
import { Button } from "@/components/ui/button";
import DonationForm from "./form";

export default function DonatePage() {
  return (
    <PublicService
      desktopAsideOnly
      title="โดเนทขึ้นจอ"
      description="โดเนทด้วย QR PromptPay หรือลิงก์อั่งเปา TrueMoney"
      logo={DonateLogo}
      aside={
        <>
          <ServiceInfo title="ก่อนโดเนท">
            <p>โดเนทขั้นต่ำ 10 บาทเพื่อส่งข้อความขึ้นไลฟ์สตรีม</p>
            <p>สแกน QR แล้วโอนตามยอดที่แสดง ระบบจะยืนยันอัตโนมัติ</p>
          </ServiceInfo>
          <ServiceInfo title="ผู้สนับสนุน">
            <p>ขอบคุณทุกคนที่สนับสนุนช่องเกนชินไม่ใช่เกมมือถือ</p>
            <Button variant="outline" asChild>
              <Link href="/donate/top">ดูอันดับผู้สนับสนุน</Link>
            </Button>
          </ServiceInfo>
        </>
      }
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="min-w-0">
          <DonationForm />
        </div>
      </div>
    </PublicService>
  );
}
export const metadata: Metadata = { title: "โดเนท" };
export const dynamic = "force-dynamic";
