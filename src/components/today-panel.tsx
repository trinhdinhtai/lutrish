import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, CircleCheck, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DeckInProgress, Progress as LearnerProgress } from "@/core";
import { learnPath, levelLabel } from "@/app/tu-vung-labels";

const panel = "grid rounded-2xl bg-card ring-1 ring-foreground/10";

/**
 * Today's vocabulary study for a Learner who has learned Words: how they
 * review, the way into Ôn tập and the Deck they last left part way, beside
 * where their Cards stand. Shown whether or not Cards are due, so the
 * way into Ôn tập stays put.
 */
export function TodayPanel({
  progress,
  resume,
}: {
  progress: LearnerProgress;
  /** The Deck in progress the Learner last sorted a Word of, if any. */
  resume?: DeckInProgress;
}) {
  const { dueToday, reviewCount, accuracy } = progress;
  const dueTomorrow = progress.forecast[0]?.dueCount ?? 0;
  const due = dueToday > 0;

  return (
    <section aria-labelledby="thong-ke-hoc-tap" className={cn(panel, "md:grid-cols-2")}>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="thong-ke-hoc-tap" className="font-medium">
          Thống kê học tập
        </h2>
        <dl className="grid grid-cols-3 gap-x-4 gap-y-4">
          <Figure label="Đến hạn" value={count(dueToday)} />
          <Figure label="Lần ôn tập" value={count(reviewCount)} />
          <Figure
            label="Độ chính xác"
            value={
              accuracy === null ? (
                <>
                  <span aria-hidden>—</span>
                  <span className="sr-only">chưa có lượt ôn nào trong 30 ngày</span>
                </>
              ) : (
                `${Math.round(accuracy * 100)}%`
              )
            }
          />
        </dl>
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
        {resume && <Resume deck={resume} primary={!due} />}
      </div>
      <CardStates progress={progress} />
    </section>
  );
}

/** A count as Vietnamese write it: 1.204. */
function count(n: number) {
  return n.toLocaleString("vi-VN");
}

function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}

/** The states of a Card, from just learned to đã thành thạo, deepening in colour. */
const STATES = [
  { key: "learning", label: "Đang học", colour: "bg-primary/30" },
  { key: "reviewing", label: "Đang ôn tập", colour: "bg-primary/65" },
  { key: "mastered", label: "Đã thành thạo", colour: "bg-primary" },
] as const;

/** Trạng thái từ vựng: how many Cards are in each state, as rows and one bar. */
function CardStates({ progress }: { progress: LearnerProgress }) {
  const { cardStates, learnedWordCount } = progress;
  return (
    <div className="flex flex-col gap-4 border-t p-5 sm:p-6 md:border-t-0 md:border-l">
      <h3 className="font-medium">
        Trạng thái từ vựng
      </h3>
      <dl className="flex flex-col gap-2 text-sm">
        {STATES.map(({ key, label, colour }) => (
          <div key={key} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", colour)} />
            <dt className="flex-1">{label}</dt>
            <dd className="font-medium tabular-nums">{count(cardStates[key])}</dd>
          </div>
        ))}
      </dl>
      {learnedWordCount > 0 && (
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {STATES.map(({ key, colour }) =>
            cardStates[key] > 0 ? (
              <div
                key={key}
                className={colour}
                style={{ width: `${(cardStates[key] / learnedWordCount) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      )}
      <p className="mt-auto flex items-center justify-between border-t pt-3 text-sm">
        <span className="text-muted-foreground">Tổng số thẻ</span>
        <span className="font-semibold tabular-nums">{count(learnedWordCount)}</span>
      </p>
    </div>
  );
}

/**
 * The Deck the Learner is part way through, straight into its Learn
 * Session, at the foot of Thống kê học tập. With nothing due, learning on
 * is the one thing to do today, so it stands out.
 */
function Resume({ deck, primary }: { deck: DeckInProgress; primary: boolean }) {
  return (
    <Link
      href={learnPath(deck)}
      className={cn(
        "mt-auto flex min-w-0 items-center gap-3 rounded-xl px-4 py-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        primary
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "ring-1 ring-foreground/10 hover:bg-muted/60",
      )}
    >
      <Play aria-hidden className={cn("size-4 shrink-0", !primary && "text-primary")} />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">Học tiếp: {deck.topic.name}</span>
        <span className={primary ? "opacity-80" : "text-muted-foreground"}>
          {" · "}
          {deck.course.title} {levelLabel(deck.course.levelScale, deck.level)}
        </span>
      </span>
      <span
        className={cn("shrink-0 tabular-nums", primary ? "opacity-80" : "text-muted-foreground")}
      >
        {deck.learnedCount}/{deck.wordCount} từ
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 opacity-70" />
    </Link>
  );
}

/** The panel while it loads, as tall as it will be, so nothing below jumps. */
export function TodayPanelSkeleton() {
  return (
    <div className={cn(panel, "md:grid-cols-2")} aria-hidden>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-11 w-full sm:w-36" />
      </div>
      <div className="hidden flex-col gap-4 border-l p-5 sm:p-6 md:flex">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-2 w-full" />
      </div>
    </div>
  );
}
