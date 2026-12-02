import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Settings } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { requireLearner } from "@/server/session";
import { SidebarNav, TabBar } from "./learner-nav";

/**
 * The frame of the Learner's pages, under /hoc and /tu-vung: a sidebar on
 * wide screens and a tab bar on phones. Study sessions (Ôn tập, a Passage
 * being translated) stay outside it, full screen.
 */
export function LearnerFrame({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <Sidebar
        collapsible="none"
        className="sticky top-0 hidden h-svh border-r md:flex"
      >
        <SidebarHeader className="px-4 pt-5 pb-4">
          <Brand />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-3">
            <SidebarNav />
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-1 border-t px-3 py-3">
          <Suspense>
            <Account />
          </Suspense>
          <Link
            href="/hoc/cai-dat"
            className={buttonVariants({ variant: "ghost", className: "justify-start" })}
          >
            <Settings aria-hidden />
            Cài đặt
          </Link>
          <SignOutButton className="justify-start" />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="flex items-center justify-between px-4 pt-5 md:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <Link
              href="/hoc/cai-dat"
              aria-label="Cài đặt"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <Settings />
            </Link>
            <SignOutButton />
          </div>
        </header>
        <div className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:py-10">
          {children}
        </div>
      </SidebarInset>
      <TabBar />
    </SidebarProvider>
  );
}

/** Who is signed in, above the sign-out button. */
async function Account() {
  const { user } = await requireLearner();
  return (
    <p className="truncate px-2 text-sm text-muted-foreground" title={user.email}>
      {user.name || user.email}
    </p>
  );
}
