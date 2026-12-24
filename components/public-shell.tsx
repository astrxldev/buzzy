"use client";

import {
  ArrowUpRight,
  BookOpen,
  Calculator,
  ChevronDown,
  Feather,
  Heart,
  Home,
  ListOrdered,
  Swords,
  Trophy,
  Wrench,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Banner from "#/banner_t.webp";
import SiteIcon from "#/favicon.webp";
import ArtifactLogo from "#/logos/artifact.webp";
import RubgramLogo from "#/logos/rubgram.webp";
import TierlistLogo from "#/logos/tierlist.webp";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const serviceTabs = [
  {
    href: "/artifact",
    logo: ArtifactLogo,
    label: "เสือกไอดีชาวบ้าน",
    short: "อาร์ติแฟกต์",
    icon: Feather,
  },
  {
    href: "/rubgram",
    logo: RubgramLogo,
    label: "รับกรรมแทนทางบ้าน",
    short: "รับกรรม",
    icon: Swords,
  },
  {
    href: "/tl",
    logo: TierlistLogo,
    label: "จัดเทียร์ลิสต์",
    short: "เทียร์ลิสต์",
    icon: ListOrdered,
  },
];
const services = [{ href: "/", label: "หน้าแรก", icon: Home }, ...serviceTabs];
const more = [
  { href: "/repair", label: "ซ่อมไอดี", icon: Wrench },
  { href: "/donate", label: "โดเนทขึ้นจอ", icon: Heart },
  { href: "/donate/top", label: "อันดับผู้สนับสนุน", icon: Trophy },
  { href: "https://guide.sudloh.com/", label: "ไกด์ตัวละคร", icon: BookOpen },
  {
    href: "https://guide.sudloh.com/commission",
    label: "คอมมิชชั่น",
    icon: Calculator,
  },
];
export function isPublicShellRoute(path: string) {
  return (
    [
      "/",
      "/artifact",
      "/rubgram",
      "/gacha",
      "/repair",
      "/donate",
      "/donate/top",
    ].includes(path) ||
    /^\/tl(?:\/[^/]+)?$/.test(path) ||
    /^\/donate\/slip\/[^/]+$/.test(path)
  );
}
function Navigation({ pathname }: { pathname: string }) {
  const { setOpenMobile, isMobile } = useSidebar();
  const navigation = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [indicator, setIndicator] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const activeHref =
    [...services, ...more].find((item) => item.href === pathname)?.href ??
    (pathname.startsWith("/donate/")
      ? "/donate"
      : pathname.startsWith("/tl/")
        ? "/tl"
        : undefined);
  useLayoutEffect(() => {
    const nav = navigation.current;
    if (!nav || isMobile) return;
    const update = () => {
      const active = Array.from(
        nav.querySelectorAll<HTMLAnchorElement>(
          '[data-slot="sidebar-menu-button"]',
        ),
      ).find((item) => item.getAttribute("href") === activeHref);
      if (!active) {
        setIndicator(null);
        return;
      }
      const rect = active.getBoundingClientRect();
      const next = {
        top: rect.top - nav.getBoundingClientRect().top + nav.scrollTop,
        height: rect.height,
      };
      setIndicator((previous) =>
        previous?.top === next.top && previous.height === next.height
          ? previous
          : next,
      );
    };
    update();
    const resize = new ResizeObserver(update);
    resize.observe(nav);
    return () => resize.disconnect();
  }, [activeHref, isMobile]);
  return (
    <>
      <SidebarHeader className="h-16 justify-center border-b px-4 group-data-[collapsible=icon]:px-1">
        <Link
          href="/"
          aria-label="หน้าหลัก เกนชินไม่ใช่เกมมือถือ"
          className="flex min-w-0 items-center justify-center gap-2"
        >
          <Image
            src={SiteIcon}
            alt=""
            loading="eager"
            className="size-8 shrink-0 object-contain"
          />
          <Image
            src={Banner}
            alt=""
            loading="eager"
            className="h-14 w-36 min-w-0 object-contain group-data-[collapsible=icon]:hidden"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent
        ref={navigation}
        className={cn(
          "relative gap-0",
          !isMobile && "[&_[data-slot=sidebar-menu-button]]:after:hidden",
        )}
        id="public-navigation"
        role="navigation"
        aria-label="เมนูหลัก"
      >
        {[
          { label: "บริการหลัก", items: services },
          { label: "เพิ่มเติม", items: more },
        ].map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu className="gap-0.5">
              {group.items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    variant="line"
                    className="min-h-11 py-1 group-data-[collapsible=icon]:min-h-8 md:min-h-8"
                    tooltip={item.label}
                    isActive={item.href === activeHref}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setOpenMobile(false)}
                      aria-current={
                        pathname === item.href
                          ? "page"
                          : item.href === activeHref
                            ? "location"
                            : undefined
                      }
                    >
                      <item.icon aria-hidden />
                      <span>{item.label}</span>
                      {item.href.startsWith("https://") && (
                        <ArrowUpRight
                          aria-hidden
                          className="ml-auto group-data-[collapsible=icon]:hidden"
                        />
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
        {!isMobile && indicator && (
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={indicator}
            transition={{
              duration: reducedMotion ? 0 : 0.3,
              ease: [0.2, 0.8, 0.2, 1],
            }}
            className="pointer-events-none absolute top-0 left-2 z-10 w-0.5"
          >
            <span className="absolute inset-x-0 inset-y-1.5 rounded-full bg-primary" />
          </motion.span>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t">
        <SidebarMenu className="gap-0.5">
          {[
            {
              href: "https://www.youtube.com/@Genshinmaichaigamemurtur",
              label: "YouTube",
              icon: "/icon/youtube.svg",
            },
            {
              href: "https://discord.gg/MWBk4JkefF",
              label: "Discord",
              icon: "/icon/discord.svg",
            },
          ].map(({ href, label, icon }) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton
                asChild
                tooltip={label}
                className="min-h-11 py-1 group-data-[collapsible=icon]:min-h-8 md:min-h-8"
              >
                <Link href={href} onClick={() => setOpenMobile(false)}>
                  <Image
                    src={icon}
                    alt=""
                    width={16}
                    height={16}
                    unoptimized
                    className="shrink-0"
                  />
                  <span>{label}</span>
                  <ArrowUpRight
                    aria-hidden
                    className="ml-auto group-data-[collapsible=icon]:hidden"
                  />
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
function PublicSidebarToggle({
  trigger,
}: {
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  const { isMobile, openMobile, open } = useSidebar();
  return (
    <SidebarTrigger
      ref={trigger}
      className="max-md:size-11"
      aria-label="เปิดหรือปิดเมนู"
      aria-expanded={isMobile ? openMobile : open}
      aria-controls="public-navigation"
    />
  );
}
export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  const compact =
    pathname === "/artifact" ||
    pathname === "/rubgram" ||
    pathname === "/tl" ||
    pathname.startsWith("/tl/");
  const [open, setOpen] = useState(!compact);
  const [tabsVisible, setTabsVisible] = useState(true);
  useLayoutEffect(() => {
    setOpen(!compact);
  }, [pathname, compact]);

  if (!isPublicShellRoute(pathname)) return children;
  const current = [...services, ...more].find(
    (item) =>
      item.href === pathname ||
      (item.href === "/tl" && pathname.startsWith("/tl/")),
  );
  return (
    <SidebarProvider lang="th" open={open} onOpenChange={setOpen}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-background focus:p-3"
      >
        ข้ามไปเนื้อหา
      </a>
      <Sidebar collapsible="icon" mobileTriggerRef={trigger}>
        <Navigation pathname={pathname} />
      </Sidebar>
      <div className="public-shell flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b bg-background/60 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4">
            <PublicSidebarToggle trigger={trigger} />
            <Link
              href="/"
              aria-label="หน้าหลัก เกนชินไม่ใช่เกมมือถือ"
              className="flex shrink-0 items-center justify-center gap-2 md:hidden"
            >
              <Image
                src={SiteIcon}
                alt=""
                loading="eager"
                className="size-8 shrink-0 object-contain"
              />
              <Image
                src={Banner}
                alt=""
                loading="eager"
                className="h-10 w-24 object-contain"
              />
            </Link>
            <span
              className={cn(
                "truncate text-sm font-semibold",
                !pathname.startsWith("/donate/slip/") && "max-md:hidden",
              )}
            >
              {current?.label ??
                (pathname === "/gacha"
                  ? "รับเปิดกาชา"
                  : pathname.endsWith("/complete")
                    ? "อัพโหลดสลิปเรียบร้อย"
                    : "อัพโหลดสลิปโดเนท")}
            </span>
            <button
              type="button"
              className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted md:hidden"
              aria-expanded={tabsVisible}
              aria-controls="mobile-service-tabs"
              aria-label={tabsVisible ? "ซ่อนเมนูบริการ" : "แสดงเมนูบริการ"}
              onClick={() => setTabsVisible((visible) => !visible)}
            >
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "size-5 transition-transform duration-200 motion-reduce:transition-none",
                  tabsVisible && "rotate-180",
                )}
              />
            </button>
          </div>
          <nav
            id="mobile-service-tabs"
            aria-label="บริการหลัก"
            inert={!tabsVisible}
            className={cn(
              "grid grid-cols-3 overflow-hidden transition-[height,opacity] duration-200 ease-in-out motion-reduce:transition-none md:hidden",
              tabsVisible ? "h-12 opacity-100" : "h-0 opacity-0",
            )}
          >
            {serviceTabs.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  pathname === item.href
                    ? "page"
                    : item.href === "/tl" && pathname.startsWith("/tl/")
                      ? "location"
                      : undefined
                }
                className={cn(
                  "flex min-h-12 items-center justify-center border-b-2 text-xs",
                  pathname === item.href ||
                    (item.href === "/tl" && pathname.startsWith("/tl/"))
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground",
                )}
              >
                <Image
                  src={item.logo}
                  alt={item.short}
                  loading="eager"
                  sizes="96px"
                  className="h-11 w-full max-w-24 object-contain"
                />
              </Link>
            ))}
          </nav>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 md:py-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
