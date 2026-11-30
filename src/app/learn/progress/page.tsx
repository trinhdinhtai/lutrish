import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import type { Progress } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Tiến độ · Lutrish" };

export default function ProgressPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Brand />
        <SignOutButton />
      </header>
      <section className="flex flex-col gap-2">
        <Link
          href="/learn"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-2 self-start",
          })}
        >
          <ArrowLeft />
          Trang học
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Tiến độ</h1>
      </section>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <ProgressReport />
      </Suspense>
    </main>
  );
}

async function ProgressReport() {
  const { learner } = await requireLearner();
  const progress = await core.progress(learner.id);

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label="Chuỗi ngày học"
          value={progress.streak}
          note={progress.studiedToday ? "Hôm nay đã học" : "Hôm nay chưa học"}
        />
        <Stat label="Thẻ đến hạn hôm nay" value={progress.dueToday} />
        <Stat label="Từ đã học" value={progress.learnedWordCount} />
      </dl>
      <Forecast forecast={progress.forecast} />
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl p-4 ring-1 ring-foreground/10">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-sm text-muted-foreground">{note}</dd>}
    </div>
  );
}

/** Forecast days are calendar dates, so they are shown as UTC dates. */
const dayLabel = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "numeric",
});

/** How many Cards fall due on each of the coming days, as bars. */
function Forecast({ forecast }: { forecast: Progress["forecast"] }) {
  const most = Math.max(1, ...forecast.map((d) => d.dueCount));
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">Thẻ đến hạn 7 ngày tới</h2>
      <ul className="flex flex-col gap-2">
        {forecast.map(({ day, dueCount }) => (
          <li key={day} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm">
            <span className="text-muted-foreground">{dayLabel.format(new Date(day))}</span>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(dueCount / most) * 100}%` }}
              />
            </div>
            <span className="text-right tabular-nums">{dueCount}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
