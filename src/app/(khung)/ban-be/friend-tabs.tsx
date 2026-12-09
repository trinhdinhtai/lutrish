"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The tabs of the Bạn bè page, each its own address: Bạn bè at /ban-be,
 * Lời mời at /ban-be/loi-moi, with `requestCount` beside it, and Tìm bạn
 * at /ban-be/tim-kiem.
 */
export function FriendTabs({ requestCount }: { requestCount?: ReactNode }) {
  const pathname = usePathname();
  const current =
    ["/ban-be/loi-moi", "/ban-be/tim-kiem"].find((tab) => pathname.startsWith(tab)) ?? "/ban-be";
  return (
    <Tabs value={current}>
      <TabsList aria-label="Bạn bè">
        <TabsTrigger value="/ban-be" nativeButton={false} render={<Link href="/ban-be" />} className="px-3">
          Bạn bè
        </TabsTrigger>
        <TabsTrigger
          value="/ban-be/loi-moi"
          nativeButton={false}
          render={<Link href="/ban-be/loi-moi" />}
          className="px-3"
        >
          Lời mời
          {requestCount}
        </TabsTrigger>
        <TabsTrigger
          value="/ban-be/tim-kiem"
          nativeButton={false}
          render={<Link href="/ban-be/tim-kiem" />}
          className="px-3"
        >
          Tìm bạn
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
