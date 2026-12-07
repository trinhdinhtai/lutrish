"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  ChartColumn,
  House,
  Languages,
  Library,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type NavItem = {
  href: string;
  label: string;
  /** A shorter label for the narrow tab bar. */
  short: string;
  icon: LucideIcon;
  /** Whether the item is the current page for `pathname`. */
  matches: (pathname: string) => boolean;
  /** Not finished yet: shown dimmed, not a link. */
  soon?: boolean;
};

const ITEMS: NavItem[] = [
  { href: "/", label: "Trang chủ", short: "Trang chủ", icon: House, matches: (p) => p === "/" },
  {
    href: "/tu-vung",
    label: "Từ vựng",
    short: "Từ vựng",
    icon: Library,
    matches: (p) => p.startsWith("/tu-vung"),
  },
  {
    href: "/hoc/luyen-dich/theo-bai",
    label: "Luyện dịch",
    short: "Dịch",
    icon: Languages,
    matches: (p) => p.startsWith("/hoc/luyen-dich"),
    soon: true,
  },
  {
    href: "/hoc/tien-do",
    label: "Tiến độ",
    short: "Tiến độ",
    icon: ChartColumn,
    matches: (p) => p.startsWith("/hoc/tien-do"),
    soon: true,
  },
];

/*
 * Below a page with a dynamic param, such as a Deck, the pathname is only
 * known at request time. Until then the menus show no current place.
 */

/**
 * The Learner's places, as the menu of the desktop sidebar. `dueBadge` sits
 * on Từ vựng: how many Cards Ôn tập has due today.
 */
export function SidebarNav({ dueBadge }: { dueBadge?: ReactNode }) {
  return (
    <Suspense fallback={<SidebarMenuItems pathname={null} dueBadge={dueBadge} />}>
      <CurrentSidebarMenuItems dueBadge={dueBadge} />
    </Suspense>
  );
}

function CurrentSidebarMenuItems({ dueBadge }: { dueBadge?: ReactNode }) {
  return <SidebarMenuItems pathname={usePathname()} dueBadge={dueBadge} />;
}

function SidebarMenuItems({
  pathname,
  dueBadge,
}: {
  pathname: string | null;
  dueBadge?: ReactNode;
}) {
  return (
    <SidebarMenu>
      {ITEMS.map((item) => {
        if (item.soon) {
          return (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton size="lg" aria-disabled>
                <item.icon aria-hidden />
                <span>{item.label}</span>
              </SidebarMenuButton>
              <SidebarMenuBadge className="font-normal text-muted-foreground">
                Sắp có
              </SidebarMenuBadge>
            </SidebarMenuItem>
          );
        }
        const current = pathname !== null && item.matches(pathname);
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              isActive={current}
              size="lg"
              render={
                <Link href={item.href} aria-current={current ? "page" : undefined} />
              }
            >
              <item.icon aria-hidden />
              <span>{item.label}</span>
            </SidebarMenuButton>
            {item.href === "/tu-vung" && dueBadge}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

/** The Learner's places, as a tab bar fixed to the bottom on phones. */
export function TabBar() {
  return (
    <Suspense fallback={<TabBarItems pathname={null} />}>
      <CurrentTabBarItems />
    </Suspense>
  );
}

function CurrentTabBarItems() {
  return <TabBarItems pathname={usePathname()} />;
}

function TabBarItems({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Điều hướng"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {ITEMS.map((item) => {
          if (item.soon) {
            return (
              <li key={item.href}>
                <span
                  aria-disabled
                  className="flex min-h-14 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium text-muted-foreground opacity-50"
                >
                  <item.icon aria-hidden className="size-5" />
                  {item.short}
                  <span className="sr-only"> (sắp có)</span>
                </span>
              </li>
            );
          }
          const current = pathname !== null && item.matches(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium outline-none focus-visible:bg-muted",
                  current ? "text-primary" : "text-muted-foreground",
                )}
              >
                <item.icon aria-hidden className="size-5" />
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
