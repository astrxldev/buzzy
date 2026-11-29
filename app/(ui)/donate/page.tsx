import type { Metadata } from "next";
import Link from "next/link";
import DonateLogo from "#/logos/donate.webp";
import Image from "@/components/image";
import DonationForm from "./form";

export default function DonatePage() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <div className="w-full max-w-md rounded-md border bg-card p-5">
        {/* oxlint-disable-next-line tailwindcss/enforce-canonical */}
        <div className="relative aspect-[304.5/30] w-full">
          <Link href="/">
            <Image
              src={DonateLogo}
              alt="Donate Logo"
              className="absolute left-1/2 w-3/4 -translate-x-1/2 -translate-y-2/3"
            />
          </Link>
        </div>
        <DonationForm />
      </div>
    </div>
  );
}
export const metadata: Metadata = { title: "โดเนท" };
export const dynamic = "force-dynamic";
