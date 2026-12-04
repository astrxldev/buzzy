import Link from "next/link";
import Image from "next/image";
import ArtifactLogo from "#/logos/artifact.webp";
import RubgramLogo from "#/logos/rubgram.webp";
import DonateLogo from "#/logos/donate.webp";
import TierlistLogo from "#/logos/tierlist.webp";
import GuideLogo from "#/logos/guide.webp";
import CommissionLogo from "#/logos/commission.webp";

const services = [
  {
    href: "/artifact",
    name: "เสือกไอดีชาวบ้าน",
    description: "ลงคิวดูอาร์ติแฟกต์เกนชินในไลฟ์สตรีม",
    action: "ลงคิวดูอาร์ติแฟกต์",
    image: ArtifactLogo,
  },
  {
    href: "/rubgram",
    name: "รับกรรมแทนทางบ้าน",
    description: "รับเล่นคอนเทนต์เอนเกมแทนคนดู ตรวจสอบบริการและราคาก่อนลงคิว",
    action: "เลือกบริการ",
    image: RubgramLogo,
  },
  {
    href: "/donate",
    name: "โดเนทขึ้นจอ",
    description: "ส่งข้อความและสนับสนุนช่องผ่าน PromptPay หรือ TrueMoney",
    action: "ส่งโดเนท",
    image: DonateLogo,
  },
];
export default function Home() {
  return (
    <div className="flex flex-col gap-10 py-6 md:py-10">
      <section className="flex max-w-2xl flex-col gap-3">
        <p className="text-sm font-medium text-primary">เกนชินไม่ใช่เกมมือถือ</p>
        <h1 className="text-3xl font-bold md:text-4xl">วันนี้ให้บัซช่วยอะไร?</h1>
        <p className="text-muted-foreground">
          เลือกบริการสำหรับไลฟ์สตรีม หรือดูไกด์และเทียร์ลิสต์ตัวละคร
        </p>
      </section>
      <section aria-label="บริการหลัก" className="grid gap-4 lg:grid-cols-3">
        {services.map((service) => (
          <Link
            key={service.href}
            href={service.href}
            className="group flex flex-col gap-5 rounded-xl border bg-card p-6 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transform-none"
          >
            <div className="flex h-36 items-center justify-center">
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
            <p className="grow text-sm leading-relaxed text-muted-foreground">
              {service.description}
            </p>
            <span className="text-sm font-medium text-primary">
              {service.action} →
            </span>
          </Link>
        ))}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">ไกด์และบริการอื่น ๆ</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { href: "/tl", label: "จัดเทียร์ลิสต์อบิส", image: TierlistLogo },
            { href: "/guide", label: "ไกด์ตัวละคร", image: GuideLogo },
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
              className="flex items-center gap-4 rounded-lg border bg-card p-4 text-sm hover:bg-accent"
            >
              <Image
                src={item.image}
                alt=""
                width={96}
                height={64}
                className="h-16 w-24 shrink-0 object-contain"
              />
              <span className="min-w-0 flex-1">{item.label}</span>
              <span aria-hidden="true">↗</span>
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
          <Link href="https://www.youtube.com/@Genshinmaichaigamemurtur">
            YouTube ↗
          </Link>
          <Link href="https://discord.gg/MWBk4JkefF">Discord ↗</Link>
          <Link href="https://git.dgnr.us/astral/buzz">Source ↗</Link>
        </div>
      </footer>
    </div>
  );
}
