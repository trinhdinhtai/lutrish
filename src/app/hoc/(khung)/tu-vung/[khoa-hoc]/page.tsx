import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Course, CuratedDeckGroup, CuratedDeckSummary } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { levelLabel } from "@/app/hoc/tu-vung/labels";

type Props = PageProps<"/hoc/tu-vung/[khoa-hoc]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await core.getCourse((await params)["khoa-hoc"]);
  return { title: `${course?.title ?? "Khoá học"} · Lutrish` };
}

export default function CoursePage(props: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Link
        href="/hoc/tu-vung"
        className={buttonVariants({
          variant: "link",
          className: "h-auto self-start px-0 text-muted-foreground",
        })}
      >
        <ChevronLeft aria-hidden />
        Từ vựng
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <CourseDecks {...props} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function CourseDecks({ params, searchParams }: Props) {
  await requireLearner();
  const [{ "khoa-hoc": slug }, query] = await Promise.all([params, searchParams]);
  const course = await core.getCourse(slug);
  if (!course) notFound();

  const levelParam = first(query["trinh-do"]);
  const level = course.levels.includes(levelParam ?? "") ? levelParam : undefined;
  const groups = await core.curatedDeckGroups({ course: slug, level });

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
        <p className="text-muted-foreground">
          Các bộ từ của khoá học theo chủ đề, lọc theo trình độ.
        </p>
      </header>

      <LevelFilter course={course} level={level} />

      {groups.length === 0 ? (
        <p className="text-muted-foreground">
          {level ? "Chưa có bộ từ nào ở trình độ này." : "Khoá học này chưa có bộ từ nào."}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <li key={group.topic.key}>
              <TopicCard course={course} group={group} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * A Vocabulary Topic of the Course `course`, with its Deck of each level,
 * easiest first. With one Deck the whole card links to it; with several,
 * each level's row does.
 */
function TopicCard({ course, group }: { course: Course; group: CuratedDeckGroup }) {
  const card =
    "flex h-full flex-col rounded-2xl bg-card ring-1 ring-foreground/10";
  const link =
    "outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50";
  const href = (deck: CuratedDeckSummary) =>
    `/hoc/tu-vung/${course.slug}/${deck.slug}`;

  if (group.decks.length === 1) {
    const [deck] = group.decks;
    return (
      <Link href={href(deck)} className={`${card} ${link} gap-1 px-5 py-4`}>
        <span className="flex items-center gap-3">
          <span className="flex-1 font-semibold tracking-tight">{group.topic.name}</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </span>
        <span className="text-sm text-muted-foreground">
          {levelLabel(course.levelScale, deck.level)} ·{" "}
          <span className="tabular-nums">{deck.wordCount} từ</span>
        </span>
      </Link>
    );
  }

  const headingId = `chu-de-${group.topic.key}`;
  return (
    <section aria-labelledby={headingId} className={card}>
      <h2 id={headingId} className="px-5 pt-4 pb-2 font-semibold tracking-tight">
        {group.topic.name}
      </h2>
      <ul className="flex flex-col divide-y">
        {group.decks.map((deck) => (
          <li key={deck.slug}>
            <Link
              href={href(deck)}
              className={`${link} flex items-center gap-3 px-5 py-3 last:rounded-b-2xl`}
            >
              <span className="flex-1 text-sm">
                {levelLabel(course.levelScale, deck.level)}
              </span>
              <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                {deck.wordCount} từ
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Links to the Course's Decks of every level, or of one level of its scale. */
function LevelFilter({ course, level }: { course: Course; level: string | undefined }) {
  const options = [
    { value: undefined, label: "Tất cả" },
    ...course.levels.map((l) => ({ value: l, label: levelLabel(course.levelScale, l) })),
  ];
  return (
    <nav aria-label="Lọc theo trình độ">
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const current = option.value === level;
          return (
            <li key={option.label}>
              <Link
                href={
                  option.value
                    ? `/hoc/tu-vung/${course.slug}?trinh-do=${encodeURIComponent(option.value)}`
                    : `/hoc/tu-vung/${course.slug}`
                }
                aria-current={current ? "page" : undefined}
                className={buttonVariants({
                  variant: current ? "default" : "outline",
                  size: "sm",
                  className: "rounded-full",
                })}
              >
                {option.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
