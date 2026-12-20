import type { StaticImageData } from "next/image";
import Link from "next/link";
import Image from "@/components/image";
import { CardHeader, CardTitle } from "@/components/ui/card";

export function QueueCardHeader({
  logo,
  title,
}: {
  logo: StaticImageData;
  title: string;
}) {
  return (
    <CardHeader className="justify-center">
      <CardTitle>
        <div className="w-[276.5px]">
          <Link href="/">
            <Image
              style={{ transform: "translateY(-70%)" }}
              className="absolute z-50"
              height={137.5}
              width={276.5}
              src={logo}
              alt={title}
            />
          </Link>
        </div>
      </CardTitle>
    </CardHeader>
  );
}
