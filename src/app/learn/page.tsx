import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "./sign-out-button";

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
  const [review, enrollments] = await Promise.all([
    core.dailyReview(learner.id),
    core.enrollmentsOf(learner.id),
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
            Chọn một bộ từ để bắt đầu. Mỗi ngày bạn sẽ học tối đa{" "}
            {learner.newWordLimit} từ mới.
          </p>
          <Link href="/learn/decks" className={buttonVariants()}>
            Chọn bộ từ
          </Link>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4">
          <h2 className="font-medium">Ôn tập hôm nay</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Thẻ đến hạn" value={review.dueCount} />
            <Stat label="Từ mới" value={review.newCount} />
          </dl>
          {review.next ? (
            <Link
              href="/learn/review"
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
          <Link
            href="/learn/decks"
            className={buttonVariants({ variant: "outline", className: "h-11" })}
          >
            Các bộ từ
          </Link>
        </div>
      )}
    </section>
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
