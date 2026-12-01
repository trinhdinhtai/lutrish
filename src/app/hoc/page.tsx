import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Flame, Languages } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button, buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Học · Lutrish" };

export default function LearnPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Brand />
        <SignOutButton />
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <Greeting />
      </Suspense>
    </main>
  );
}

async function Greeting() {
  const { user, learner } = await requireLearner();
  const [review, enrollments, progress] = await Promise.all([
    core.dailyReview(learner.id),
    core.enrollmentsOf(learner.id),
    core.progress(learner.id),
  ]);
  const allPaused = enrollments.every((e) => e.paused);

  return (
    <section className="flex flex-col items-start gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {/* Magic link sign-ups have no name. */}
        {user.name ? `Xin chào, ${user.name}` : "Xin chào"}
      </h1>

      {enrollments.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-muted-foreground">
            Chọn một bộ từ của Lutrish để bắt đầu. Mỗi ngày bạn sẽ học tối đa{" "}
            {learner.newWordLimit} từ mới.
          </p>
          <Link href="/hoc/bo-tu" className={buttonVariants()}>
            Xem bộ từ của Lutrish
          </Link>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4">
          <StreakBadge streak={progress.streak} studiedToday={progress.studiedToday} />
          <h2 className="font-medium">Ôn tập hôm nay</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Thẻ đến hạn" value={review.dueCount} />
            <Stat label="Từ mới" value={review.newCount} />
          </dl>
          {review.next ? (
            <Link
              href="/hoc/on-tap"
              className={buttonVariants({ size: "lg", className: "h-11" })}
            >
              Bắt đầu ôn tập
            </Link>
          ) : allPaused ? (
            <p className="text-muted-foreground">
              Bạn đang tạm dừng mọi bộ từ. Tiếp tục một bộ để ôn tập lại.
            </p>
          ) : (
            <p className="text-muted-foreground">
              Bạn đã học xong hôm nay. Hẹn gặp lại ngày mai!
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/hoc/bo-tu"
              className={buttonVariants({ variant: "outline", className: "h-11" })}
            >
              Bộ từ của Lutrish
            </Link>
            <Link
              href="/hoc/tien-do"
              className={buttonVariants({ variant: "outline", className: "h-11" })}
            >
              Tiến độ
            </Link>
          </div>
        </div>
      )}

      <TranslationPractice />
    </section>
  );
}

/** The ways into translation practice, below Daily Review. */
function TranslationPractice() {
  return (
    <div className="flex w-full flex-col gap-4 border-t pt-6">
      <div className="flex items-center gap-2">
        <Languages aria-hidden className="size-5 text-primary" />
        <h2 className="font-medium">Luyện dịch</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Dịch từng câu trong bài đọc về công việc, Anh → Việt hoặc Việt → Anh.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/hoc/luyen-dich/theo-bai"
          className={buttonVariants({ variant: "outline", className: "h-11" })}
        >
          Theo bài
        </Link>
        <Button variant="outline" className="h-11" disabled>
          Câu ngẫu nhiên (sắp có)
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl p-4 ring-1 ring-foreground/10">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** The Learner's Streak and whether today counts toward it yet. */
function StreakBadge({ streak, studiedToday }: { streak: number; studiedToday: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl p-4 ring-1 ring-foreground/10">
      <Flame
        aria-hidden
        className={studiedToday ? "size-8 text-primary" : "size-8 text-muted-foreground"}
      />
      <div className="flex flex-col">
        <span className="font-semibold tabular-nums">Chuỗi {streak} ngày</span>
        <span className="text-sm text-muted-foreground">
          {studiedToday ? "Hôm nay bạn đã học" : "Hôm nay bạn chưa học"}
        </span>
      </div>
    </div>
  );
}
