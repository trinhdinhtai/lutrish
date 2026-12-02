import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ChevronRight,
  CircleCheck,
  Flame,
  Library,
  Pause,
  Shuffle,
  TextQuote,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { deckLabel } from "@/app/tu-vung-labels";
import type {
  DailyReview,
  EnrollmentSummary,
  Progress as LearnerProgress,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = { title: "Hôm nay · Lutrish" };

/** A panel of the dashboard: white on the frost ground. */
const panel = "rounded-2xl bg-card ring-1 ring-foreground/10";

export default function TodayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const { user, learner } = await requireLearner();
  const [review, enrollments, progress, decks] = await Promise.all([
    core.dailyReview(learner.id),
    core.enrollmentsOf(learner.id),
    core.progress(learner.id),
    core.listCuratedDecks(),
  ]);
  const titles = new Map(decks.map((d) => [d.slug, deckLabel(d)]));
  const started = enrollments.length > 0;

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        {/* Magic link sign-ups have no name. */}
        {user.name ? `Xin chào, ${user.name}` : "Xin chào"}
      </h1>

      {/*
        DOM order is the phone order (today, then the Streak, then the rest);
        from lg the Streak and forecast move to a column on the right.
      */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-x-8 lg:gap-y-10">
        <div className="lg:col-start-1">
          {started ? (
            <ReviewToday
              review={review}
              allPaused={enrollments.every((e) => e.paused)}
              dueTomorrow={progress.forecast[0]?.dueCount ?? 0}
            />
          ) : (
            <FirstDeck newWordLimit={learner.newWordLimit} />
          )}
        </div>

        {started && (
          <aside
            aria-label="Thành tích"
            className="flex flex-col gap-4 lg:col-start-2 lg:row-span-3 lg:row-start-1"
          >
            <Streak progress={progress} />
            <Forecast forecast={progress.forecast} />
          </aside>
        )}

        {started && (
          <div className="lg:col-start-1">
            <StudiedDecks enrollments={enrollments} titles={titles} />
          </div>
        )}

        <div className="lg:col-start-1">
          <Vocabulary />
        </div>

        <div className="lg:col-start-1">
          <TranslationPractice />
        </div>
      </div>
    </div>
  );
}

/** The one place to start today's study: Daily Review, or why there is none. */
function ReviewToday({
  review,
  allPaused,
  dueTomorrow,
}: {
  review: DailyReview;
  allPaused: boolean;
  dueTomorrow: number;
}) {
  return (
    <section
      aria-labelledby="on-tap-hom-nay"
      className={`${panel} flex flex-col gap-6 p-5 sm:p-7`}
    >
      <h2 id="on-tap-hom-nay" className="font-medium">
        Ôn tập hôm nay
      </h2>
      <dl className="flex gap-10 sm:gap-14">
        <Figure label="Thẻ đến hạn" value={review.dueCount} />
        <Figure label="Từ mới" value={review.newCount} />
      </dl>
      {review.next ? (
        <Link
          href="/hoc/on-tap"
          className={buttonVariants({
            size: "lg",
            className: "h-11 w-full sm:w-auto sm:self-start sm:px-8",
          })}
        >
          Bắt đầu ôn tập
        </Link>
      ) : allPaused ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Pause aria-hidden className="mt-0.5 size-4 shrink-0" />
          Bạn đang tạm dừng mọi bộ từ. Tiếp tục một bộ để ôn tập lại.
        </p>
      ) : (
        <p className="flex items-start gap-2 text-sm">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Bạn đã học xong hôm nay.{" "}
            <span className="text-muted-foreground">
              {dueTomorrow > 0
                ? `Ngày mai có ${dueTomorrow} thẻ đến hạn.`
                : "Hẹn gặp lại ngày mai!"}
            </span>
          </span>
        </p>
      )}
    </section>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-4xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}

/** For a Learner with no Deck yet: the way to their first one. */
function FirstDeck({ newWordLimit }: { newWordLimit: number }) {
  return (
    <section
      aria-labelledby="bat-dau"
      className={`${panel} flex flex-col items-start gap-4 p-5 sm:p-7`}
    >
      <div className="flex flex-col gap-1.5">
        <h2 id="bat-dau" className="font-medium">
          Bắt đầu với một bộ từ
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          Chọn một bộ từ của Lutrish. Mỗi ngày bạn sẽ học tối đa {newWordLimit} từ
          mới và ôn lại đúng lúc sắp quên.
        </p>
      </div>
      <Link href="/hoc/bo-tu" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
        Xem bộ từ của Lutrish
      </Link>
    </section>
  );
}

/** The Streak, whether today counts yet, and the Words learned so far. */
function Streak({ progress }: { progress: LearnerProgress }) {
  const { streak, studiedToday, learnedWordCount } = progress;
  return (
    <section aria-labelledby="chuoi-ngay" className={`${panel} flex flex-col gap-4 p-5`}>
      <div className="flex items-center gap-3">
        <span
          className={
            studiedToday
              ? "grid size-10 place-items-center rounded-full bg-primary/10 text-primary"
              : "grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"
          }
        >
          <Flame aria-hidden className="size-5" />
        </span>
        <div className="flex flex-col">
          <h2 id="chuoi-ngay" className="font-semibold tabular-nums">
            Chuỗi {streak} ngày
          </h2>
          <p className="text-sm text-muted-foreground">
            {studiedToday ? "Hôm nay bạn đã học" : "Hôm nay bạn chưa học"}
          </p>
        </div>
      </div>
      <p className="border-t pt-4 text-sm text-muted-foreground">
        <span className="font-medium text-foreground tabular-nums">{learnedWordCount}</span>{" "}
        từ đã học
      </p>
    </section>
  );
}

/** Vietnamese weekday abbreviations, by `Date.getUTCDay()`. */
const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** A forecast day, a calendar date such as "2026-12-02", as its weekday. */
function weekday(day: string) {
  return WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
}

/**
 * How many Cards fall due on each of the coming days, as bars. Wide screens
 * only: on phones it would push the Decks down, and Tiến độ has it in full.
 */
function Forecast({ forecast }: { forecast: LearnerProgress["forecast"] }) {
  const most = Math.max(0, ...forecast.map((d) => d.dueCount));
  return (
    <section
      aria-labelledby="sap-den-han"
      className={`${panel} hidden flex-col gap-4 p-5 lg:flex`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="sap-den-han" className="font-medium">
          7 ngày tới
        </h2>
        <Link
          href="/hoc/tien-do"
          className={buttonVariants({ variant: "link", className: "h-auto px-0" })}
        >
          Tiến độ
        </Link>
      </div>
      {most === 0 ? (
        <p className="text-sm text-muted-foreground">
          Chưa có thẻ nào đến hạn trong 7 ngày tới.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {forecast.map(({ day, dueCount }) => (
            <li
              key={day}
              className="grid grid-cols-[1.75rem_1fr_1.75rem] items-center gap-3 text-sm"
            >
              <span className="text-muted-foreground">{weekday(day)}</span>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(dueCount / most) * 100}%` }}
                />
              </div>
              <span className="text-right tabular-nums">
                {dueCount}
                <span className="sr-only"> thẻ</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The Decks the Learner studies, with how far they have got in each. */
function StudiedDecks({
  enrollments,
  titles,
}: {
  enrollments: EnrollmentSummary[];
  titles: Map<string, string>;
}) {
  return (
    <section aria-labelledby="bo-tu-dang-hoc" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="bo-tu-dang-hoc" className="font-medium">
          Bộ từ đang học
        </h2>
        <Link
          href="/hoc/bo-tu"
          className={buttonVariants({ variant: "link", className: "h-auto px-0" })}
        >
          Tất cả bộ từ
        </Link>
      </div>
      <ul className={`${panel} flex flex-col divide-y`}>
        {enrollments.map((e) => (
          <li key={e.deckSlug} className="px-5 py-4">
            <Progress
              value={e.introducedWordCount}
              max={Math.max(e.wordCount, 1)}
              aria-valuetext={`${e.introducedWordCount}/${e.wordCount} từ`}
            >
              <ProgressLabel className="flex items-center gap-2">
                {titles.get(e.deckSlug) ?? e.deckSlug}
                {e.paused && <Badge variant="secondary">Tạm dừng</Badge>}
              </ProgressLabel>
              <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                {e.introducedWordCount}/{e.wordCount} từ
              </span>
            </Progress>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The way into the Từ vựng area: its Courses and their Decks. */
function Vocabulary() {
  return (
    <section aria-labelledby="tu-vung" className="flex flex-col gap-3">
      <h2 id="tu-vung" className="font-medium">
        Từ vựng
      </h2>
      <Link
        href="/tu-vung"
        className={`${panel} flex items-center gap-4 px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50`}
      >
        <Library aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="font-medium">Khoá học và bộ từ</span>
          <span className="text-sm text-muted-foreground">
            Bộ từ theo mục tiêu như TOEIC hay IELTS, lọc theo trình độ của bạn.
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </section>
  );
}

/** The ways into translation practice. */
function TranslationPractice() {
  return (
    <section aria-labelledby="luyen-dich" className="flex flex-col gap-3">
      <h2 id="luyen-dich" className="font-medium">
        Luyện dịch
      </h2>
      <ul className={`${panel} flex flex-col divide-y`}>
        <li>
          <Link
            href="/hoc/luyen-dich/theo-bai"
            className="flex items-center gap-4 rounded-2xl px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <TextQuote aria-hidden className="size-5 shrink-0 text-primary" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="font-medium">Theo bài</span>
              <span className="text-sm text-muted-foreground">
                Dịch từng câu của một bài đọc về công việc, Anh → Việt hoặc Việt → Anh.
              </span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
        <li className="flex items-center gap-4 px-5 py-4 text-muted-foreground">
          <Shuffle aria-hidden className="size-5 shrink-0" />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="font-medium">Câu ngẫu nhiên</span>
            <span className="text-sm">Từng câu lấy từ mọi bài đọc ở trình độ bạn chọn.</span>
          </span>
          <Badge variant="outline">Sắp có</Badge>
        </li>
      </ul>
    </section>
  );
}
