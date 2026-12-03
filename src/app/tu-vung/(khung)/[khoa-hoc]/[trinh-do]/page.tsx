import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, CircleCheck, GraduationCap, Library } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ProgressRing } from "@/components/progress-ring";
import { Separator } from "@/components/ui/separator";
import type { CuratedDeckSummary } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  deckPath,
  learnPath,
  levelLabel,
  levelOfSlug,
  practicePath,
} from "@/app/tu-vung-labels";
import { LearnModeDialog } from "@/app/tu-vung/learn-mode-dialog";
import { TOPIC_ICONS } from "../../topic-icons";
import { TopicsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  const title =
    course && level
      ? `${course.title} ${levelLabel(course.levelScale, level)}`
      : "Khoá học";
  return { title: `${title} · Lutrish` };
}

export default function BandPage({ params }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <Suspense fallback={<TopicsSkeleton />}>
        <BandTopics params={params} />
      </Suspense>
    </div>
  );
}

/** The Vocabulary Topics of one level of a Course, each linking to its Deck. */
async function BandTopics({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  if (!course || !level) notFound();
  // A Course has at most one Deck of each level and Topic (ADR 0005).
  const filter = { course: course.slug, level };
  const [decks, learned, inProgress] = await Promise.all([
    core.listCuratedDecks(filter),
    core.learnedWordCounts(learner.id, filter),
    core.decksInProgress(learner.id),
  ]);
  const studying = new Set(inProgress.map((d) => d.slug));
  if (decks.length === 0) notFound();

  const wordCount = decks.reduce((sum, d) => sum + d.wordCount, 0);
  const learnedCount = decks.reduce((sum, d) => sum + (learned[d.slug] ?? 0), 0);
  const doneCount = decks.filter(
    (d) => d.wordCount > 0 && (learned[d.slug] ?? 0) >= d.wordCount,
  ).length;
  return (
    <>
      <header className="flex flex-col gap-4">
        {/* Where the level sits, as links: one line for what a back link and the Course name said. */}
        <Breadcrumb aria-label="Đường dẫn">
          <BreadcrumbList>
            <BreadcrumbItem>
              {/* The same icon as Từ vựng in the navigation. */}
              <BreadcrumbLink
                render={<Link href="/tu-vung" />}
                className="inline-flex items-center gap-1.5"
              >
                <Library aria-hidden className="size-4" />
                Từ vựng
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href={`/tu-vung/${course.slug}`} />}
                className="inline-flex items-center gap-1.5"
              >
                <GraduationCap aria-hidden className="size-4" />
                {course.title}
              </BreadcrumbLink>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {/* A ring stays compact where a bar would cross a wide page as a sliver. */}
        <div className="flex items-center gap-4">
          <ProgressRing
            value={learnedCount}
            max={wordCount}
            label="Tiến độ của trình độ"
            valueText={`${learnedCount}/${wordCount} từ đã học, ${doneCount}/${decks.length} chủ đề đã xong`}
          />
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">
              <span className="sr-only">{course.title} </span>
              {levelLabel(course.levelScale, level)}
            </h1>
            <div className="flex gap-4">
              <LevelFigure done={learnedCount} total={wordCount} label="Từ đã học" />
              <Separator orientation="vertical" />
              <LevelFigure done={doneCount} total={decks.length} label="Chủ đề đã xong" />
            </div>
          </div>
        </div>
      </header>
      {/* Columns follow the room beside the sidebar, not the window, so a card stays wide enough for its title. */}
      {/* Rows sit apart enough for the Đang học badge on a card's top edge. */}
      <ul className="grid grid-cols-1 gap-x-3 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {decks.map((deck) => (
          <li key={deck.slug}>
            <TopicCard
              deck={deck}
              learned={learned[deck.slug] ?? 0}
              studying={studying.has(deck.slug)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/** One figure of a level: how many of how many, over what it counts. */
function LevelFigure({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <p className="flex flex-col">
      <span className="text-xl font-semibold tabular-nums">
        {done}
        <span className="text-sm font-normal text-muted-foreground">/{total}</span>
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </p>
  );
}

/**
 * A Vocabulary Topic's Deck, with how much of it the Learner has learned;
 * clicking it opens the choice of how to learn it, or once learned, how to
 * practice it, with a way to its list of Words.
 */
function TopicCard({
  deck,
  learned,
  studying,
}: {
  deck: CuratedDeckSummary;
  learned: number;
  /** Whether the Learner has started sorting its Words and not finished. */
  studying: boolean;
}) {
  const Icon = TOPIC_ICONS[deck.topic.key];
  const done = deck.wordCount > 0 && learned >= deck.wordCount;
  const share = deck.wordCount > 0 ? learned / deck.wordCount : 0;

  return (
    <LearnModeDialog
      topicName={deck.topic.name}
      href={done ? practicePath(deck) : learnPath(deck)}
      practice={done}
      listHref={deckPath(deck)}
      className="group relative flex h-full w-full flex-col gap-4 text-left rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow,background-color] duration-200 ease-out hover:shadow-md hover:ring-primary/30 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {/* On the card's top edge, clear of the title. */}
      {studying && <Badge className="absolute -top-2.5 right-4">Đang học</Badge>}
      <span className="flex items-start gap-3">
        <span
          aria-hidden
          // A topic under way has its icon filled, to be found at a glance.
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground",
            studying ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
          )}
        >
          <Icon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold tracking-tight text-balance">{deck.topic.name}</span>
          {/* Where the Learner stands sits by the word count, so every bar spans the card. */}
          {done ? (
            // One phrase, like "Đã học 12/35 từ", so a narrow card wraps it as text.
            <span className="text-sm font-medium text-primary tabular-nums">
              <CircleCheck aria-hidden className="mr-1 inline size-3.5 align-[-0.15em]" />
              Đã học hết <span className="whitespace-nowrap">{deck.wordCount} từ</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground tabular-nums">
              {/* An empty bar says not started; the count is all that needs saying. */}
              {learned > 0 && "Đã học "}
              <span className="whitespace-nowrap">
                {learned > 0 ? `${learned}/${deck.wordCount}` : deck.wordCount} từ
              </span>
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      </span>
      <span aria-hidden className="mt-auto block h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
    </LearnModeDialog>
  );
}
