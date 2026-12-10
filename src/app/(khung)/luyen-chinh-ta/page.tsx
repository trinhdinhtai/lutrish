import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationCard } from "./dictation-card";

export const metadata: Metadata = { title: "Luyện chính tả · Flumii" };

export default function DictationPage() {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện chính tả</h1>
        <p className="text-muted-foreground">
          Nghe từng câu tiếng Anh rồi gõ lại đúng câu vừa nghe. Chọn một bộ bài để bắt đầu.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <CollectionList />
      </Suspense>
    </div>
  );
}

/** Every Dictation Collection with how many published lessons it has, and how many the Learner completed. */
async function CollectionList() {
  const { learner } = await requireLearner();
  const collections = await core.dictationCollections(learner.id);
  if (collections.length === 0) {
    return <p className="text-muted-foreground">Chưa có bộ bài nghe nào.</p>;
  }
  return (
    <ul className={TOPIC_GRID}>
      {collections.map(({ slug, name, lessonCount, completedCount }) => (
        <li key={slug}>
          <DictationCard
            href={`/luyen-chinh-ta/${slug}`}
            title={name}
            detail={
              lessonCount > 0 ? `${lessonCount} bài · ${completedCount} đã hoàn thành` : "Chưa có bài"
            }
          />
        </li>
      ))}
    </ul>
  );
}
