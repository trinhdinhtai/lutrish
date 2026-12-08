import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OVERLOAD_DUE_COUNT } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { bandPath } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { LearnSessionSkeleton } from "@/components/loading";
import { lessonMode } from "@/lib/lesson";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { LearnSessionView } from "@/components/learn-session-view";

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
 * A Learn Session on a Curated Deck, full screen like Ôn tập: Ghi nhớ sâu,
 * or Học nhanh với Flashcard with ?mode=nhanh.
 */
export default function LearnPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 lg:max-w-3xl">
      <Suspense fallback={<LearnSessionSkeleton />}>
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
  const mode = lessonMode((await searchParams).mode);
  const found = await deckOf(params);
  if (!found) notFound();
  const { deck } = found;
  const session = await core.learnSession(learner.id, deck.slug);
  if (!session) notFound();
  const [lists, holding] = await Promise.all([
    core.wordLists(learner.id),
    core.listsHoldingWords(learner.id, session.words.map((w) => w.id)),
  ]);

  return (
    <FreshOnVisit>
      <LearnSessionView
        key={mode}
        mode={mode}
        source="deck"
        deckName={deck.topic.name}
        backHref={bandPath(deck.course.slug, deck.level)}
        words={session.words}
        pool={deck.words}
        newWordsLeftToday={session.newWordsLeftToday}
        overloaded={session.dueCount > OVERLOAD_DUE_COUNT}
        accent={learner.accent}
        lists={lists.map(({ id, name }) => ({ id, name }))}
        holding={holding}
      />
    </FreshOnVisit>
  );
}
