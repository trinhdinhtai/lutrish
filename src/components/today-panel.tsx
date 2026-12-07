import Link from "next/link";
import { CircleCheck, Flame, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DeckInProgress, Progress as LearnerProgress } from "@/core";
import { learnPath, levelLabel } from "@/app/tu-vung-labels";

const panel = "grid rounded-2xl bg-card ring-1 ring-foreground/10";

/**
 * Today's vocabulary study for a Learner who has learned Words: the Cards
 * due for Ôn tập and the way into it, beside the Deck they last left part
 * way. Shown whether or not Cards are due, so the way into Ôn tập stays put.
 */
export function TodayPanel({
  progress,
  resume,
  withStats = true,
}: {
  progress: LearnerProgress;
  /** The Deck in progress the Learner last sorted a Word of, if any. */
  resume?: DeckInProgress;
  /** Words learned and the Streak; off where the page shows them already. */
  withStats?: boolean;
}) {
  const { dueToday, learnedWordCount, streak } = progress;
  const dueTomorrow = progress.forecast[0]?.dueCount ?? 0;
  const due = dueToday > 0;

  return (
    <section
      aria-labelledby="thong-ke-hoc-tap"
      className={cn(panel, resume && "md:grid-cols-2")}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="thong-ke-hoc-tap" className="font-medium">
          Thống kê học tập
        </h2>
        <p className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold tracking-tight tabular-nums">{dueToday}</span>
          <span className="text-muted-foreground">thẻ đến hạn</span>
        </p>
        {due ? (
          <Link
            href="/tu-vung/on-tap"
            className={buttonVariants({
              size: "lg",
              className: "h-11 w-full sm:w-auto sm:self-start sm:px-8",
            })}
          >
            Ôn {dueToday} thẻ
          </Link>
        ) : (
          <p className="flex items-start gap-2 text-sm">
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Đã ôn hết hôm nay.{" "}
              <span className="text-muted-foreground">
                {dueTomorrow > 0 ? `Mai có ${dueTomorrow} thẻ.` : "Hẹn gặp lại ngày mai!"}
              </span>
            </span>
          </p>
        )}
        {withStats && (
          <p className="mt-auto flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <span>
              <span className="font-medium text-foreground tabular-nums">{learnedWordCount}</span>{" "}
              từ đã học
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <Flame aria-hidden className="size-4 text-primary" />
              Chuỗi{" "}
              <span className="font-medium text-foreground tabular-nums">{streak}</span> ngày
            </span>
          </p>
        )}
      </div>
      {resume && <Resume deck={resume} primary={!due} />}
    </section>
  );
}

/**
 * The Deck the Learner is part way through, straight into its Learn
 * Session. With nothing due, learning on is the one thing to do today.
 */
function Resume({ deck, primary }: { deck: DeckInProgress; primary: boolean }) {
  return (
    <div className="flex flex-col gap-4 border-t p-5 sm:p-6 md:border-t-0 md:border-l">
      <h3 className="font-medium">Học tiếp</h3>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="truncate font-medium">{deck.topic.name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {deck.course.title} {levelLabel(deck.course.levelScale, deck.level)}
        </p>
      </div>
      <Progress
        value={deck.learnedCount}
        max={deck.wordCount}
        aria-label={`Đã học ${deck.learnedCount}/${deck.wordCount} từ`}
        className="flex-nowrap items-center"
      >
        <span className="order-last shrink-0 text-xs text-muted-foreground tabular-nums">
          {deck.learnedCount}/{deck.wordCount} từ
        </span>
      </Progress>
      <Link
        href={learnPath(deck)}
        className={buttonVariants({
          variant: primary ? "default" : "outline",
          size: "lg",
          className: "mt-auto h-11 w-full sm:w-auto sm:self-start sm:px-6",
        })}
      >
        <Play aria-hidden />
        Học tiếp
      </Link>
    </div>
  );
}

/** The panel while it loads, as tall as it will be, so nothing below jumps. */
export function TodayPanelSkeleton() {
  return (
    <div className={cn(panel, "md:grid-cols-2")} aria-hidden>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-11 w-full sm:w-36" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="hidden flex-col gap-4 border-l p-5 sm:p-6 md:flex">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-11 w-32" />
      </div>
    </div>
  );
}
