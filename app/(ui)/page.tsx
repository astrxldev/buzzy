import Image from "next/image";
import Link from "next/link";
import ArtifactLogo from "#/logos/artifact.webp";
import CommissionLogo from "#/logos/commission.webp";
import DonateLogo from "#/logos/donate.webp";
import GuideLogo from "#/logos/guide.webp";
import RubgramLogo from "#/logos/rubgram.webp";
import TierlistLogo from "#/logos/tierlist.webp";
import { ArrowUpRight, ChevronRight } from "lucide-react";

const services = [
  {
    href: "/artifact",
    name: "เสือกไอดีชาวบ้าน",
    description: "ลงคิวดูอาร์ติแฟกต์เกนชินในไลฟ์สตรีม",
    image: ArtifactLogo,
  },
  {
    href: "/rubgram",
    name: "รับกรรมแทนทางบ้าน",
    description: "รับเล่นคอนเทนต์เอนเกมแทนคนดู ตรวจสอบบริการและราคาก่อนลงคิว",
    image: RubgramLogo,
  },
  {
    href: "/tl",
    name: "จัดเทียร์ลิสต์อบิส",
    description: "จัดเทียร์ลิสต์ตัวละครสำหรับ Abyss และ Stygian",
    image: TierlistLogo,
  },
];
export default function Home() {
  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      <section className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-bold md:text-4xl">เกนชินไม่ใช่เกมมือถือ</h1>
        <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
          ลงคิวดูอาร์ติแฟกต์ รับเล่นเอนเกม และจัดเทียร์ลิสต์ตัวละคร
        </p>
      </section>
      <section aria-label="บริการหลัก" className="grid gap-4 lg:grid-cols-3">
        {services.map((service) => (
          <Link
            key={service.href}
            href={service.href}
            className="group flex flex-col gap-5 rounded-2xl border bg-card p-5 transition-[transform,border-color,background-color] hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent/30 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0 motion-reduce:transition-none lg:p-6"
          >
            <div className="flex h-40 items-center justify-center rounded-xl bg-muted/30 p-3 lg:h-44">
              <Image
                src={service.image}
                alt=""
                loading="eager"
                width={240}
                height={140}
                className="max-h-36 w-full object-contain"
              />
            </div>
            <h2 className="text-xl font-semibold">{service.name}</h2>
            <div className="flex grow items-center gap-4">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">
                {service.description}
              </p>
              <ChevronRight
                aria-hidden="true"
                className="shrink-0 text-primary transition-colors group-hover:text-primary/80 group-focus-visible:text-primary/80"
              />
            </div>
          </Link>
        ))}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">ไกด์และบริการอื่น ๆ</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { href: "/donate", label: "โดเนทขึ้นจอ", image: DonateLogo },
            { href: "https://guide.sudloh.com/", label: "ไกด์ตัวละคร", image: GuideLogo },
            {
              href: "https://guide.sudloh.com/commission",
              label: "คอมมิชชั่นคำนวณดาเมจ",
              image: CommissionLogo,
            },
            { href: "/donate/top", label: "อันดับผู้สนับสนุน", image: DonateLogo },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-4 rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:border-primary/40 hover:bg-accent/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Image
                src={item.image}
                alt=""
                width={96}
                height={64}
                className="h-16 w-24 shrink-0 object-contain"
              />
              <span className="min-w-0 flex-1">{item.label}</span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          ))}
        </div>
      </section>
      <footer className="flex flex-wrap justify-between gap-4 border-t pt-6 text-xs leading-relaxed text-muted-foreground">
        <p>
          buzz.sudloh.com is not affiliated with HoYoverse.
          <br />
          Game content and materials belong to HoYoverse.
        </p>
        <div className="flex gap-4">
          <Link href="https://www.youtube.com/@Genshinmaichaigamemurtur" className="inline-flex items-center gap-1">
            YouTube <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
          <Link href="https://discord.gg/MWBk4JkefF" className="inline-flex items-center gap-1">
            Discord <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
          <Link href="https://git.dgnr.us/astral/buzz" className="inline-flex items-center gap-1">
            Source <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
