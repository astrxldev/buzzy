import { ArrowUpRight, ChevronRight, Trophy, Wrench } from "lucide-react";
import Link from "next/link";
import Banner from "#/banner.webp";
import ArtifactBackground from "#/bgassets/buzzbg1-r2.webp";
import RubgramBackground from "#/bgassets/buzzbg2-r1.webp";
import TierlistBackground from "#/bgassets/buzzbg5-r1.webp";
import ArtifactLogo from "#/logos/artifact.webp";
import CommissionLogo from "#/logos/commission.webp";
import DonateLogo from "#/logos/donate.webp";
import GuideLogo from "#/logos/guide.webp";
import RubgramLogo from "#/logos/rubgram.webp";
import TierlistLogo from "#/logos/tierlist.webp";
import Image from "@/components/image";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";

const services = [
  {
    href: "/artifact",
    name: "เสือกไอดีชาวบ้าน",
    description: "ลงคิวดูอาร์ติแฟกต์ในไลฟ์",
    image: ArtifactLogo,
    background: ArtifactBackground,
  },
  {
    href: "/rubgram",
    name: "รับกรรมแทนทางบ้าน",
    description: "ดูราคาและลงคิวให้เล่นเอนเกมแทน",
    image: RubgramLogo,
    background: RubgramBackground,
  },
  {
    href: "/tl",
    name: "จัดเทียร์ลิสต์อบิส",
    description: "จัดอันดับตัวละครใน Abyss และ Stygian",
    image: TierlistLogo,
    background: TierlistBackground,
  },
];

const groups = [
  {
    title: "ไกด์และบริการอื่น ๆ",
    links: [
      {
        href: "https://guide.sudloh.com/",
        name: "ไกด์ตัวละคร",
        image: GuideLogo,
        external: true,
      },
      {
        href: "https://guide.sudloh.com/commission",
        name: "คอมมิชชั่นคำนวณดาเมจ",
        image: CommissionLogo,
        external: true,
      },
      {
        href: "/repair",
        name: "ซ่อมไอดี",
        icon: <Wrench aria-hidden size={20} />,
      },
    ],
  },
  {
    title: "โดเนทและชุมชน",
    links: [
      { href: "/donate", name: "โดเนทขึ้นจอ", image: DonateLogo },
      {
        href: "/donate/top",
        name: "อันดับผู้สนับสนุน",
        icon: <Trophy aria-hidden size={20} />,
      },
      {
        href: "https://discord.gg/MWBk4JkefF",
        name: "Discord",
        icon: <Image src="/icon/discord.svg" alt="" width={24} height={24} />,
        external: true,
      },
    ],
  },
];

const youtube = "https://www.youtube.com/@Genshinmaichaigamemurtur";

export default function Home() {
  return (
    <div className="@container flex flex-col gap-6 [&_a]:scroll-mt-32 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:-outline-offset-2 [&_a:focus-visible]:outline-foreground">
      <h1>
        <Link href={youtube} className="block overflow-hidden rounded-xl">
          <Image
            src={Banner}
            alt="เกนชินไม่ใช่เกมมือถือ บน YouTube"
            sizes="(max-width: 600px) 520px, (max-width: 1280px) 100vw, 1216px"
            fetchPriority="high"
            loading="eager"
            className="h-auto min-h-[min(22cqw,5rem)] w-full object-cover object-[80%_center]"
          />
        </Link>
      </h1>
      <section
        aria-label="บริการหลัก"
        className="grid gap-3 @2xl:grid-cols-3 @4xl:gap-5"
      >
        {services.map(({ href, name, description, image, background }) => (
          <Item
            key={href}
            asChild
            variant="outline"
            className="group flex-nowrap gap-0 overflow-hidden rounded-xl bg-card p-0 @2xl:flex-col"
          >
            <Link href={href}>
              <div className="relative isolate flex w-1/3 max-w-48 shrink-0 items-center justify-center self-stretch overflow-hidden p-2 @2xl:h-36 @2xl:w-full @2xl:max-w-none @2xl:p-5 @5xl:h-40">
                <Image
                  src={background}
                  alt=""
                  fill
                  unoptimized
                  className="-z-10 object-cover opacity-55"
                />
                <Image
                  src={image}
                  alt=""
                  sizes="(max-width: 960px) 160px, 224px"
                  loading="eager"
                  className="h-auto w-full max-w-56 object-contain motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:group-hover:scale-103"
                />
              </div>
              <ItemContent className="w-full flex-row items-center gap-2 p-3 @2xl:p-4 @5xl:p-5">
                <div className="flex-1">
                  <h2 className="text-base font-semibold @4xl:text-lg">
                    {name}
                  </h2>
                  <ItemDescription className="mt-1 line-clamp-none">
                    {description}
                  </ItemDescription>
                </div>
                <ChevronRight
                  aria-hidden
                  size={18}
                  className="shrink-0 text-muted-foreground group-hover:text-foreground"
                />
              </ItemContent>
            </Link>
          </Item>
        ))}
      </section>
      <div className="grid gap-6 @2xl:grid-cols-2 @4xl:gap-8">
        {groups.map(({ title, links }) => (
          <section key={title} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{title}</h2>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {links.map(({ href, name, image, icon, external }) => {
                const Arrow = external ? ArrowUpRight : ChevronRight;
                return (
                  <li key={href}>
                    <Item
                      asChild
                      size="sm"
                      className="min-h-16 flex-nowrap rounded-none"
                    >
                      <Link href={href}>
                        <span className="flex w-18 shrink-0 justify-center">
                          {image ? (
                            <Image
                              src={image}
                              alt=""
                              sizes="72px"
                              className="h-auto w-full"
                            />
                          ) : (
                            icon
                          )}
                        </span>
                        <ItemContent>
                          <ItemTitle>{name}</ItemTitle>
                        </ItemContent>
                        <Arrow
                          aria-hidden
                          size={16}
                          className="shrink-0 text-muted-foreground"
                        />
                      </Link>
                    </Item>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <footer
        lang="en"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs leading-relaxed text-muted-foreground"
      >
        <Separator />
        <p>
          This site is not affiliated with HoYoverse. Game content and materials
          belong to HoYoverse.
        </p>
        <div className="flex gap-2">
          <Button asChild variant="ghost" className="min-h-11">
            <Link href={youtube}>
              <Image src="/icon/youtube.svg" alt="" width={20} height={20} />{" "}
              YouTube <ArrowUpRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="https://git.dgnr.us/astral/buzz">
              <Image src="/icon/gitea.svg" alt="" width={20} height={20} />{" "}
              Source <ArrowUpRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </footer>
    </div>
  );
}
