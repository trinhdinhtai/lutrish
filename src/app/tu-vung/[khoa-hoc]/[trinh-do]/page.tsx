import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { deckPath, levelLabel, levelOfSlug } from "@/app/tu-vung-labels";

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
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <BandTopics params={params} />
      </Suspense>
    </div>
  );
}

/** The Vocabulary Topics of one level of a Course, each linking to its Deck. */
async function BandTopics({ params }: { params: Props["params"] }) {
  await requireLearner();
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  if (!course || !level) notFound();
  // A Course has at most one Deck of each level and Topic (ADR 0005).
  const decks = await core.listCuratedDecks({ course: course.slug, level });
  if (decks.length === 0) notFound();

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {course.title}{" "}
          <span className="font-normal text-muted-foreground">
            · {levelLabel(course.levelScale, level)}
          </span>
        </h1>
        <p className="text-muted-foreground">
          {decks.length} chủ đề. Mở một chủ đề để xem các từ trong đó.
        </p>
      </header>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {decks.map((deck) => (
          <li key={deck.slug}>
            <Link
              href={deckPath(deck)}
              className="flex h-full items-center gap-3 rounded-2xl bg-card px-5 py-4 ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-semibold tracking-tight">{deck.topic.name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {deck.wordCount} từ
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
