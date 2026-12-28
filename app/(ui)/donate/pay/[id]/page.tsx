import { ArrowLeft } from "lucide-react";
import Image from "@/components/image";
import logo from "#/logos/donate.webp";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AstralPayment } from "@/components/astral-payment";
import { checkoutStatus } from "@/lib/astral-checkout-actions";

export default async function DonationPayment({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const checkout = await checkoutStatus(id, true);
  if (!checkout) notFound();
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-12">
      <header className="mb-5 flex items-center gap-3">
        <Image
          src={logo}
          alt=""
          width={56}
          height={56}
          className="size-14 object-contain"
        />
        <div>
          <h1 className="text-xl font-bold">ชำระเงินโดเนท</h1>
          <p className="text-sm text-muted-foreground">
            ยอดโดเนท {checkout.requested} บาท
          </p>
        </div>
      </header>
      <AstralPayment initial={checkout} cancelHref="/donate" />
      {["cancelled", "failed", "expired"].includes(checkout.state) && (
        <Link
          href="/donate"
          className="mt-5 flex min-h-11 items-center justify-center gap-2 text-sm font-medium hover:underline"
        >
          <ArrowLeft size={16} />
          กลับไปสร้างรายการใหม่
        </Link>
      )}
    </main>
  );
}
