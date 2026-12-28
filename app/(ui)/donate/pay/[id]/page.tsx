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
    <main className="mx-auto grid max-w-xl gap-4 p-6">
      <h1 className="text-xl font-bold">ชำระเงินโดเนท</h1>
      <AstralPayment initial={checkout} />
      <Link href="/donate" className="underline">
        กลับหน้าโดเนท
      </Link>
    </main>
  );
}
