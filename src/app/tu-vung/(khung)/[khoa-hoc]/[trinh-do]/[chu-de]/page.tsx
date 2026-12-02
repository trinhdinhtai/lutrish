import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, CircleCheck, GraduationCap, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress, ProgressLabel } from "@/components/ui/progress";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  bandPath,
  learnPath,
  levelLabel,
  partOfSpeechLabel,
} from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import { WordsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]">;

async function deckOf(params: Props["params"]) {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  return deckAt(course, level, topic);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await deckOf(params);
  return { title: `${found?.deck.topic.name ?? "Bộ từ"} · Lutrish` };
}

export default function DeckPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Suspense fallback={<WordsSkeleton />}>
        <DeckWords params={params} />
      </Suspense>
    </div>
  );
}

async function DeckWords({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const found = await deckOf(params);
  if (!found) notFound();
  const { course, deck } = found;
  const learnedIds = await core.learnedWordIds(learner.id, deck.slug);

  const learned = new Set(learnedIds);
  const total = deck.words.length;

  return (
    <>
      <Link
        href={bandPath(course.slug, deck.level)}
        className={buttonVariants({
          variant: "link",
          className: "h-auto self-start px-0 text-muted-foreground",
        })}
      >
        <ChevronLeft aria-hidden />
        {course.title} · {levelLabel(course.levelScale, deck.level)}
      </Link>

      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{deck.topic.name}</h1>
          <Badge variant="secondary">{levelLabel(course.levelScale, deck.level)}</Badge>
        </div>
        {learned.size < total && (
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Học từ mới">
            <Link
              href={learnPath(deck)}
              className={buttonVariants({
                size: "lg",
                className: "h-auto flex-col items-start gap-0.5 px-4 py-3 text-left whitespace-normal",
              })}
            >
              <span className="flex items-center gap-2">
                <GraduationCap aria-hidden />
                Nạp sâu ghi nhớ
              </span>
              <span className="text-xs font-normal opacity-85">
                Học kỹ từng từ qua chép lại, quiz và viết lại.
              </span>
            </Link>
            <Link
              href={`${learnPath(deck)}?mode=nhanh`}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "h-auto flex-col items-start gap-0.5 px-4 py-3 text-left whitespace-normal",
              })}
            >
              <span className="flex items-center gap-2">
                <Zap aria-hidden />
                Nạp nhanh với Flashcard
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                Chỉ lật thẻ và tự chấm, đi qua nhiều từ nhanh hơn.
              </span>
            </Link>
          </div>
        )}
      </header>

      <Progress
        value={learned.size}
        max={Math.max(total, 1)}
        aria-valuetext={`${learned.size}/${total} từ đã học`}
      >
        <ProgressLabel>Đã học</ProgressLabel>
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {learned.size}/{total} từ
        </span>
      </Progress>

      {total === 0 ? (
        <p className="text-muted-foreground">Bộ từ này chưa có từ nào.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {deck.words.map((word) => {
            const isLearned = learned.has(word.id);
            return (
              <li key={word.id} className="flex items-start gap-4 px-5 py-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span lang="en" className="font-medium break-words">
                      {word.term}
                    </span>
                    <span className="text-sm text-muted-foreground italic">
                      {partOfSpeechLabel(word.partOfSpeech)}
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Anh <span lang="en">{word.ipaUk}</span>
                    <span aria-hidden> · </span>
                    Mỹ <span lang="en">{word.ipaUs}</span>
                  </p>
                  <p>{word.meaning}</p>
                </div>
                {isLearned && (
                  <Badge variant="outline" className="mt-0.5 text-primary">
                    <CircleCheck aria-hidden />
                    Đã học
                  </Badge>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
