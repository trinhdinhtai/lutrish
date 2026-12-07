import type { Metadata } from "next";
import { Suspense } from "react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { CourseBands, bandsOf } from "./course-bands";
import { BandsSkeleton } from "@/components/loading";
import { VocabularyTabs } from "../vocabulary-tabs";
import { ReviewBanner } from "../review-banner";

export const metadata: Metadata = { title: "Từ vựng · Lutrish" };

export default function VocabularyPage() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <VocabularyTabs current="courses" />
      <Suspense>
        <ReviewBanner />
      </Suspense>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Từ vựng</h1>
        <p className="text-muted-foreground">
          Chọn khoá học và trình độ theo mục tiêu của bạn, rồi mở một chủ đề để
          xem các từ trong đó.
        </p>
      </header>
      <Suspense fallback={<BandsSkeleton />}>
        <CourseList />
      </Suspense>
    </div>
  );
}

/** Every Course with published Decks, each with its levels. */
async function CourseList() {
  const { learner } = await requireLearner();
  const [courses, decks, learned, inProgress] = await Promise.all([
    core.listCourses(),
    core.listCuratedDecks(),
    core.learnedWordCounts(learner.id, {}),
    core.decksInProgress(learner.id),
  ]);
  const learnerDecks = { learned, studying: new Set(inProgress.map((d) => d.slug)) };
  // A Course shows once it has a published Deck.
  const open = courses.filter((course) => bandsOf(course, decks).length > 0);

  if (open.length === 0) {
    return <p className="text-muted-foreground">Chưa có khoá học nào.</p>;
  }
  return open.map((course) => (
    <CourseBands key={course.slug} course={course} decks={decks} learner={learnerDecks} />
  ));
}
