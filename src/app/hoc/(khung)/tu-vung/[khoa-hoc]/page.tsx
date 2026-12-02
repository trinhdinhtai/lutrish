import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Course, CuratedDeckSummary } from "@/core";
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
  const { byTopic, groups } = await core.curatedDeckGroups({ course: slug, level });

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
        <p className="text-muted-foreground">Các bộ từ của khoá học, lọc theo trình độ.</p>
      </header>

      <LevelFilter course={course} level={level} />

      {groups.length === 0 ? (
        <p className="text-muted-foreground">
          {level ? "Chưa có bộ từ nào ở trình độ này." : "Khoá học này chưa có bộ từ nào."}
        </p>
      ) : byTopic ? (
        groups.map((group) => {
          const headingId = `chu-de-${group.topic?.key ?? "khac"}`;
          return (
            <section
              key={headingId}
              aria-labelledby={headingId}
              className="flex flex-col gap-3"
            >
              <h2 id={headingId} className="text-lg font-semibold tracking-tight">
                {group.topic?.name ?? "Chủ đề khác"}
              </h2>
              <DeckList course={course} decks={group.decks} />
            </section>
          );
        })
      ) : (
        <DeckList course={course} decks={groups[0].decks} />
      )}
    </>
  );
}

/** Links to the Decks `decks` of the Course `course`, in the order given. */
function DeckList({
  course,
  decks,
}: {
  course: Course;
  decks: CuratedDeckSummary[];
}) {
  return (
    <ul className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
      {decks.map((deck) => (
        <li key={deck.slug}>
          <Link
            href={`/hoc/tu-vung/${course.slug}/${deck.slug}`}
            className="flex items-center gap-4 rounded-2xl px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{deck.title}</span>
                <Badge variant="secondary">
                  {levelLabel(course.levelScale, deck.level)}
                </Badge>
              </span>
              <span className="text-sm text-muted-foreground">{deck.description}</span>
            </span>
            <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
              {deck.wordCount} từ
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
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
