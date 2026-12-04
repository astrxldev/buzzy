import type { Metadata } from "next";
import Link from "next/link";
import DonateLogo from "#/logos/donate.webp";
import { PublicService, ServiceInfo } from "@/components/public-service";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DonationForm from "./form";

export default function DonatePage() {
  return (
    <PublicService
      title="โดเนทขึ้นจอ"
      description="ส่งข้อความและสนับสนุนช่อง เลือกวิธีชำระเงินแล้วส่งสลิปหรือใส่ลิงก์อั่งเปาเพื่อยืนยัน"
      logo={DonateLogo}
      aside={
        <>
          <ServiceInfo title="ก่อนโดเนท">
            <p>โดเนทได้ตั้งแต่ 1 บาท ข้อความขึ้นไลฟ์สตรีมเมื่อโดเนทตั้งแต่ 10 บาท</p>
            <p>สำหรับ PromptPay ให้ตรวจสอบยอดเงินก่อนโอน แล้วแนบสลิปในฟอร์ม</p>
            <p>หากโอนด้วยมือถือ สามารถสแกน QR สำหรับอัพโหลดสลิปจากอีกเครื่องได้</p>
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
      <Card>
        <CardHeader>
          <CardTitle>ส่งโดเนท</CardTitle>
        </CardHeader>
        <CardContent>
          <DonationForm />
        </CardContent>
      </Card>
    </PublicService>
  );
}
export const metadata: Metadata = { title: "โดเนท" };
export const dynamic = "force-dynamic";
