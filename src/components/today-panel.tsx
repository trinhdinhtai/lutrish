import Link from "next/link";
import { ChevronRight, CircleCheck, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { DeckInProgress, Progress } from "@/core";
import { learnPath } from "@/app/tu-vung-labels";

/**
 * Today's vocabulary study for a Learner who has learned Words: the Cards
 * due for Ôn tập and the way into it, then the Deck they last left part way.
 * Shown whether or not Cards are due, so the way into Ôn tập stays put.
 */
export function TodayPanel({
  progress,
  resume,
  withStats = true,
}: {
  progress: Progress;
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
      aria-labelledby="hom-nay"
      className="flex flex-col rounded-2xl bg-card ring-1 ring-foreground/10"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <h2 id="hom-nay" className="font-medium">
          Hôm nay
        </h2>
        <dl className="flex flex-wrap gap-x-10 gap-y-4 sm:gap-x-14">
          <Figure label="Thẻ đến hạn" value={dueToday} />
          {withStats && <Figure label="Từ đã học" value={learnedWordCount} />}
          {withStats && <Figure label="Chuỗi ngày" value={streak} />}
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
              Bạn đã ôn hết thẻ hôm nay.{" "}
              <span className="text-muted-foreground">
                {dueTomorrow > 0
                  ? `Ngày mai có ${dueTomorrow} thẻ đến hạn.`
                  : "Hẹn gặp lại ngày mai!"}
              </span>
            </span>
          </p>
        )}
      </div>
      {resume && <Resume deck={resume} primary={!due} />}
    </section>
  );
}

/** The Deck the Learner is part way through, straight into its Learn Session. */
function Resume({ deck, primary }: { deck: DeckInProgress; primary: boolean }) {
  const label = (
    <>
      <span className="font-medium">Học tiếp:</span>{" "}
      <span className="truncate">{deck.topic.name}</span>
    </>
  );
  const counts = `${deck.learnedCount}/${deck.wordCount} từ`;

  // With nothing due, learning on is the one thing to do today.
  if (primary) {
    return (
      <div className="border-t p-5 sm:px-6">
        <Link
          href={learnPath(deck)}
          className={buttonVariants({
            size: "lg",
            className: "h-11 w-full min-w-0 sm:w-auto sm:max-w-sm sm:px-6",
          })}
        >
          <Play aria-hidden />
          <span className="truncate">Học tiếp: {deck.topic.name}</span>
        </Link>
      </div>
    );
  }
  return (
    <Link
      href={learnPath(deck)}
      className="flex items-center gap-3 rounded-b-2xl border-t px-5 py-4 text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-6"
    >
      <span className="flex min-w-0 flex-1">{label}</span>
      <span className="shrink-0 text-muted-foreground tabular-nums">{counts}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
