import Link from "next/link";
import { Layers } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

/** The way into Ôn tập from Từ vựng, shown only while Cards are due today. */
export async function ReviewBanner() {
  const { learner } = await requireLearner();
  const { dueCount } = await core.dailyReview(learner.id);
  if (dueCount === 0) return null;

  return (
    <section
      aria-labelledby="on-tap-hom-nay"
      className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex items-center gap-3">
        <Layers aria-hidden className="size-5 shrink-0 text-primary" />
        <h2 id="on-tap-hom-nay" className="font-medium">
          Ôn tập hôm nay{" "}
          <span className="font-normal text-muted-foreground tabular-nums">
            · {dueCount} thẻ đến hạn
          </span>
        </h2>
      </div>
      <Link href="/tu-vung/on-tap" className={buttonVariants({ className: "sm:px-5" })}>
        Bắt đầu ôn
      </Link>
    </section>
  );
}
