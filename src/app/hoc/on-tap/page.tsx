import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PartyPopper, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { ReviewCard } from "./review-card";
import { UndoButton } from "./undo-button";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = { title: "Ôn tập · Lutrish" };

export default function ReviewPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6">
      <Suspense fallback={<PageSkeleton />}>
        <Review />
      </Suspense>
    </main>
  );
}

async function Review() {
  const { learner } = await requireLearner();
  const { dueCount, newCount, next, canUndo } = await core.dailyReview(learner.id);

  return (
    <>
      <header className="flex items-center justify-between">
        <Link
          href="/hoc"
          aria-label="Thoát ôn tập"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
        >
          <X />
        </Link>
        <div className="flex items-center gap-2">
          {next && (
            <p className="flex gap-4 text-sm text-muted-foreground tabular-nums">
              <span>Đến hạn: {dueCount}</span>
              <span>Từ mới: {newCount}</span>
            </p>
          )}
          {canUndo && <UndoButton />}
        </div>
      </header>
      {next ? <ReviewCard key={next.wordId} item={next} /> : <Done />}
    </>
  );
}

function Done() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <PartyPopper className="size-12 text-primary" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Xong hôm nay!</h1>
      <p className="max-w-xs text-muted-foreground">
        Bạn đã ôn hết thẻ đến hạn và học đủ từ mới. Hẹn gặp lại ngày mai.
      </p>
      <Link href="/hoc" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
        Về trang học
      </Link>
    </section>
  );
}
