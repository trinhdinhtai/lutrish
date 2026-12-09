import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Placeholders shown while a page's content loads, shaped like what comes.
 * Screen readers hear "Đang tải…" once; globals.css keeps the shapes still
 * for people who ask for reduced motion.
 */
function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex w-full flex-col gap-6", className)}>
      <span className="sr-only">Đang tải…</span>
      <div aria-hidden className="contents">
        {children}
      </div>
    </div>
  );
}

/** A page heading and the line under it. */
function HeadingSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-7 w-56 max-w-full" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

/**
 * A level's topics: columns follow the room beside the sidebar (an
 * `@container` above), and rows sit apart enough for the Đang học badge
 * on a card's top edge. Shared with the page, so loading lays out alike.
 */
export const TOPIC_GRID =
  "grid grid-cols-1 gap-x-3 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4";

/** Any page: a heading and a list. */
export function PageSkeleton() {
  return (
    <Loading>
      <HeadingSkeleton />
      <div className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** A ProgressHeader: the ring beside the title and figures. */
function ProgressHeaderSkeleton() {
  return (
    <div className="flex items-center gap-4">
      <Skeleton className="size-18 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-12 w-64 max-w-full" />
      </div>
    </div>
  );
}

/**
 * Courses, each with a card for each of its levels; with `header`, one
 * Course's levels under its page's ProgressHeader.
 */
export function BandsSkeleton({ header = false }: { header?: boolean }) {
  return (
    <Loading>
      {header && <ProgressHeaderSkeleton />}
      <div className="flex flex-col gap-4">
        {!header && <Skeleton className="h-7 w-32" />}
        <div className={TOPIC_GRID}>
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className="flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
            >
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-40 max-w-full" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** A level of a Course: its heading, progress and Topic cards. */
export function TopicsSkeleton() {
  return (
    <Loading>
      <ProgressHeaderSkeleton />
      <div className={TOPIC_GRID}>
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2 pt-0.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-12" />
              </div>
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** A Deck: its heading, progress and Words. */
export function WordsSkeleton() {
  return (
    <Loading>
      <HeadingSkeleton />
      <Skeleton className="h-2 w-full" />
      <div className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 px-5 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

/**
 * A Learn Session as it opens: the way out beside the Deck's name, the
 * LESSON_SIZE slots for Words picked, the card of the Word over its covered
 * meaning, and Để sau, Biết rồi and Học.
 */
export function LearnSessionSkeleton() {
  return (
    <Loading className="flex-1 gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="-ml-2 size-9 shrink-0 rounded-lg" />
          {/* Line for line as SessionHeader's name and mode (24px and 20px), so the row keeps its height. */}
          <div className="flex flex-col">
            <span className="flex h-6 items-center">
              <Skeleton className="h-4.5 w-44" />
            </span>
            <span className="flex h-5 items-center">
              <Skeleton className="h-3.5 w-24" />
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-8 rounded-lg border border-dashed border-foreground/15" />
            ))}
          </div>
          {/* A line of small text, 20px like the real count. */}
          <div className="flex h-5 items-center justify-between">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-5">
          <Skeleton className="h-7 w-20 rounded-full" />
          <Skeleton className="h-11 w-48" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-6 w-40" />
        </div>
        <div className="flex flex-1 items-center justify-center border-t px-5 py-5">
          <Skeleton className="h-10 w-44 rounded-full" />
        </div>
      </div>
      {/* The same box as the session's sticky bar of choices, so the buttons do not move. */}
      <div className="-mx-4 -mb-6 px-4 pt-2 pb-4 sm:-mx-6 sm:px-6">
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="h-14 rounded-lg" />
        </div>
      </div>
    </Loading>
  );
}
