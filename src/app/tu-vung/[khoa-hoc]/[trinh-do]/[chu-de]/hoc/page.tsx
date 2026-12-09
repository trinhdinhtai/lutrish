import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OVERLOAD_DUE_COUNT } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { bandPath, learnPath, levelLabel, practicePath } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { LearnSessionSkeleton } from "@/components/loading";
import { lessonMode } from "@/lib/lesson";
import { FreshOnVisit } from "@/components/fresh-on-visit";
import { LearnSessionView } from "@/components/learn-session-view";
import { DeckSidebar } from "@/app/tu-vung/deck-sidebar";
import { DECK_SIDEBAR_COOKIE } from "@/app/tu-vung/deck-sidebar-cookie";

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
      <Suspense fallback={<LearnSessionSkeleton deckSidebar />}>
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
  // The level's other Decks, to switch to without leaving the session first.
  const level = { course: deck.course.slug, level: deck.level };
  const [lists, holding, decks, learned, jar] = await Promise.all([
    core.wordLists(learner.id),
    core.listsHoldingWords(learner.id, session.words.map((w) => w.id)),
    core.listCuratedDecks(level),
    core.learnedWordCounts(learner.id, level),
    cookies(),
  ]);
  // Switching keeps the mode the Learner chose.
  const query = mode === "nhanh" ? "?mode=nhanh" : "";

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
        aside={
          <DeckSidebar
            // Keyed by Deck: switching to another starts it afresh, its sheet closed.
            key={deck.slug}
            levelName={levelLabel(deck.course.levelScale, deck.level)}
            currentSlug={deck.slug}
            // Shown on a wide screen unless the Learner put it away.
            defaultWideOpen={jar.get(DECK_SIDEBAR_COOKIE)?.value !== "dong"}
            decks={decks.map((d) => {
              const done = d.wordCount > 0 && (learned[d.slug] ?? 0) >= d.wordCount;
              return {
                slug: d.slug,
                name: d.topic.name,
                done,
                href: (done ? practicePath(d) : learnPath(d)) + query,
              };
            })}
          />
        }
      />
    </FreshOnVisit>
  );
}
