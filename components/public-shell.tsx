"use client";

import Link from "next/link";
import Image from "next/image";
import Banner from "#/banner_t.webp";
import SiteIcon from "#/favicon.webp";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import {
  Home,
  Feather,
  LoaderPinwheel,
  Heart,
  Table,
  BookOpen,
  Trophy,
  ArrowUpRight,
} from "lucide-react";
import { useRef, type ReactNode, type RefObject } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

const services = [
  { href: "/", label: "หน้าหลัก", short: "หน้าหลัก", icon: Home },
  {
    href: "/artifact",
    label: "เสือกไอดีชาวบ้าน",
    short: "อาร์ติแฟกต์",
    icon: Feather,
  },
  {
    href: "/rubgram",
    label: "รับกรรมแทนทางบ้าน",
    short: "รับกรรม",
    icon: LoaderPinwheel,
  },
  { href: "/donate", label: "โดเนทขึ้นจอ", short: "โดเนท", icon: Heart },
];
const more = [
  { href: "/donate/top", label: "อันดับผู้สนับสนุน", icon: Trophy },
  { href: "/tl", label: "จัดเทียร์ลิสต์", icon: Table },
  { href: "/guide", label: "ไกด์ตัวละคร", icon: BookOpen },
  {
    href: "https://guide.sudloh.com/commission",
    label: "คอมมิชชั่น",
    icon: ArrowUpRight,
  },
];
export function isPublicShellRoute(path: string) {
  return (
    ["/", "/artifact", "/rubgram", "/donate", "/donate/top"].includes(path) ||
    /^\/donate\/slip\/[^/]+$/.test(path)
  );
}
function Navigation({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar();
  return (
    <>
      <SidebarHeader className="h-16 justify-center border-b px-4 group-data-[collapsible=icon]:px-1">
        <Link
          href="/"
          aria-label="หน้าหลัก เกนชินไม่ใช่เกมมือถือ"
          className="flex min-w-0 items-center justify-center"
        >
          <Image
            src={Banner}
            alt=""
            loading="eager"
            className="h-14 w-full object-contain group-data-[collapsible=icon]:hidden"
          />
          <Image
            src={SiteIcon}
            alt=""
            className="hidden size-8 object-contain group-data-[collapsible=icon]:block"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent
        id="public-navigation"
        role="navigation"
        aria-label="เมนูหลัก"
      >
        {[
          { label: "บริการหลัก", items: services },
          { label: "เพิ่มเติม", items: more },
        ].map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    tooltip={item.label}
                    isActive={
                      pathname === item.href ||
                      (item.href === "/donate" &&
                        pathname.startsWith("/donate/"))
                    }
                  >
                    <Link
                      href={item.href}
                      onClick={() => setOpenMobile(false)}
                      aria-current={
                        pathname === item.href
                          ? "page"
                          : item.href === "/donate" &&
                              pathname.startsWith("/donate/")
                            ? "location"
                            : undefined
                      }
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t p-4">
        <Link
          aria-label="Discord"
          className="truncate text-sm text-muted-foreground"
          href="https://discord.gg/MWBk4JkefF"
        >
          Discord ↗
        </Link>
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
      aria-label="เปิดหรือปิดเมนู"
      aria-expanded={isMobile ? openMobile : open}
      aria-controls="public-navigation"
    />
  );
}
export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!isPublicShellRoute(pathname)) return children;
  const current = [...services, ...more].find((item) => item.href === pathname);
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-card focus:p-3"
      >
        ข้ามไปเนื้อหา
      </a>
      <Sidebar collapsible="icon" mobileTriggerRef={trigger}>
        <Navigation pathname={pathname} />
      </Sidebar>
      <div className="public-shell flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 md:px-6">
            <PublicSidebarToggle trigger={trigger} />
            <Link
              href="/"
              aria-label="หน้าหลัก เกนชินไม่ใช่เกมมือถือ"
              className="shrink-0 md:hidden"
            >
              <Image
                src={Banner}
                alt=""
                loading="eager"
                className="h-10 w-24 object-contain"
              />
            </Link>
            <span className="truncate text-sm font-semibold">
              {current?.label ??
                (pathname.endsWith("/complete")
                  ? "อัพโหลดสลิปเรียบร้อย"
                  : "อัพโหลดสลิปโดเนท")}
            </span>
          </div>
          <nav
            aria-label="บริการหลัก"
            className="grid grid-cols-4 border-t md:hidden"
          >
            {services.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  pathname === item.href
                    ? "page"
                    : item.href === "/donate" && pathname.startsWith("/donate/")
                      ? "location"
                      : undefined
                }
                className={cn(
                  "flex min-h-12 items-center justify-center border-b-2 text-xs",
                  pathname === item.href ||
                    (item.href === "/donate" && pathname.startsWith("/donate/"))
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground",
                )}
              >
                {item.short}
              </Link>
            ))}
          </nav>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6"
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
