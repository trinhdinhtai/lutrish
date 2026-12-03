import { Suspense, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Skeleton } from "@/components/ui/skeleton";
import { UserMenu } from "@/components/user-menu";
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
        <SidebarFooter className="border-t p-3">
          <Suspense fallback={<AccountSkeleton />}>
            <Account />
          </Suspense>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Stays at the top as the page scrolls, like the tab bar at the bottom. */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card/95 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 backdrop-blur-sm md:hidden">
          <Brand />
          <Suspense fallback={<Skeleton className="size-9 rounded-full" />}>
            <Account compact />
          </Suspense>
        </header>
        <div className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:py-10">
          {children}
        </div>
      </SidebarInset>
      <TabBar />
    </SidebarProvider>
  );
}

/** Who is signed in, as the menu of their account. */
async function Account({ compact = false }: { compact?: boolean }) {
  const { user } = await requireLearner();
  return (
    <UserMenu
      user={{ name: user.name, email: user.email, image: user.image }}
      compact={compact}
    />
  );
}

/** The account row while it loads: avatar, name and email. */
function AccountSkeleton() {
  return (
    <div className="flex items-center gap-3 p-2">
      <Skeleton className="size-8 rounded-full" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  );
}
