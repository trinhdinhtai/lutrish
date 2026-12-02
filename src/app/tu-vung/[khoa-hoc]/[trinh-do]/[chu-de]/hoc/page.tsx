import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OVERLOAD_DUE_COUNT } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { bandPath } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { PageSkeleton } from "@/components/loading";
import { LearnSessionView, type LessonMode } from "./learn-session-view";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]/hoc">;

async function deckOf(params: Props["params"]) {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  return deckAt(course, level, topic);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await deckOf(params);
  return { title: `Học từ mới · ${found?.deck.topic.name ?? "Bộ từ"} · Lutrish` };
}

/**
 * A Learn Session on a Curated Deck, full screen like Ôn tập: Nạp sâu ghi
 * nhớ, or Nạp nhanh với Flashcard with ?mode=nhanh.
 */
export default function LearnPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6">
      <Suspense fallback={<PageSkeleton />}>
        <Learn params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Learn({
  params,
  searchParams,
}: Pick<Props, "params" | "searchParams">) {
  const { learner } = await requireLearner();
  const mode: LessonMode = (await searchParams).mode === "nhanh" ? "nhanh" : "sau";
  const found = await deckOf(params);
  if (!found) notFound();
  const { deck } = found;
  const session = await core.learnSession(learner.id, deck.slug);
  if (!session) notFound();

  return (
    <LearnSessionView
      key={mode}
      mode={mode}
      deckName={deck.topic.name}
      backHref={bandPath(deck.course.slug, deck.level)}
      words={session.words}
      pool={deck.words}
      newWordsLeftToday={session.newWordsLeftToday}
      overloaded={session.dueCount > OVERLOAD_DUE_COUNT}
      accent={learner.accent}
    />
  );
}
