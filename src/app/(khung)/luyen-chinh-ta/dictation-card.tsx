import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** A Dictation Collection or a Dictation Lesson as a card that opens it. */
export function DictationCard({
  href,
  title,
  detail,
  badge,
}: {
  href: string;
  title: string;
  /** How big it is, under the title. */
  detail: string;
  badge?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex h-full items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {badge}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold tracking-tight">{title}</span>
        <span className="text-sm text-muted-foreground tabular-nums">{detail}</span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
      />
    </Link>
  );
}
