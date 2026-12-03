import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Progress, ProgressLabel } from "@/components/ui/progress";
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
    <div className="flex w-full flex-col gap-6">
      <Link
        href="/tu-vung"
        className={buttonVariants({
          variant: "link",
          className: "h-auto self-start px-0 text-muted-foreground",
        })}
      >
        <ChevronLeft aria-hidden />
        Từ vựng
      </Link>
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

  return (
    <>
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {course.title}{" "}
            <span className="font-normal text-muted-foreground">
              · {levelLabel(course.levelScale, level)}
            </span>
          </h1>
          <p className="text-muted-foreground">
            <span className="tabular-nums">{decks.length}</span> chủ đề,{" "}
            <span className="tabular-nums">{wordCount}</span> từ. Chọn một chủ đề
            để học từ mới.
          </p>
        </div>
        <Progress
          value={learnedCount}
          max={Math.max(wordCount, 1)}
          aria-valuetext={`${learnedCount}/${wordCount} từ đã học`}
          className="max-w-md"
        >
          <ProgressLabel>Đã học</ProgressLabel>
          <span className="ml-auto text-sm text-muted-foreground tabular-nums">
            {learnedCount}/{wordCount} từ
          </span>
        </Progress>
      </header>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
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
      className="group flex h-full w-full flex-col gap-4 text-left rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow,background-color] duration-200 ease-out hover:shadow-md hover:ring-primary/30 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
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
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold tracking-tight text-balance">
              {deck.topic.name}
            </span>
            {studying && <Badge variant="secondary">Đang học</Badge>}
          </span>
          {/* Where the Learner stands sits by the word count, so every bar spans the card. */}
          {done ? (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
              {deck.wordCount} từ ·
              <span className="inline-flex items-center gap-1 font-medium text-primary">
                <CircleCheck aria-hidden className="size-3.5" />
                Đã học hết
              </span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground tabular-nums">
              {/* An empty bar says not started; the count is all that needs saying. */}
              {learned > 0 ? `Đã học ${learned}/${deck.wordCount} từ` : `${deck.wordCount} từ`}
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
