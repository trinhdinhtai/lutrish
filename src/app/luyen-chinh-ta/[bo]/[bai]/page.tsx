import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { PageSkeleton } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationView } from "./dictation-view";

type Props = PageProps<"/luyen-chinh-ta/[bo]/[bai]">;

export const metadata: Metadata = { title: "Luyện chính tả · Flumii" };

/** A Dictation Lesson being done, full screen like the other study sessions. */
export default function DictationLessonPage({ params }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-4 pb-6 sm:px-6">
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </main>
  );
}

async function Lesson({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { bo, bai } = await params;
  if (!isUuid(bai)) notFound();
  const lesson = await core.openDictationLesson(learner.id, bai);
  if (!lesson) notFound();
  if (lesson.collection.slug !== bo) redirect(`/luyen-chinh-ta/${lesson.collection.slug}/${lesson.id}`);
  return (
    <FreshOnVisit>
      <DictationView lesson={lesson} />
    </FreshOnVisit>
  );
}
