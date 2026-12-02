import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Course, CuratedDeckSummary } from "@/core";
import { bandPath, levelLabel } from "@/app/tu-vung-labels";

/** The levels of `course` that have published Decks among `decks`, easiest first. */
export function bandsOf(course: Course, decks: CuratedDeckSummary[]) {
  return course.levels
    .map((level) => {
      const own = decks.filter(
        (d) => d.course.slug === course.slug && d.level === level,
      );
      return {
        level,
        topicCount: own.length,
        wordCount: own.reduce((sum, d) => sum + d.wordCount, 0),
      };
    })
    .filter((band) => band.topicCount > 0);
}

/**
 * A Course with a card for each of its levels that has published Decks,
 * linking to that level's page. Renders nothing for a Course with none.
 */
export function CourseBands({
  course,
  decks,
  heading = "h2",
}: {
  course: Course;
  decks: CuratedDeckSummary[];
  heading?: "h1" | "h2";
}) {
  const bands = bandsOf(course, decks);
  if (bands.length === 0) return null;
  const Heading = heading;
  const headingId = `khoa-hoc-${course.slug}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <Heading
        id={headingId}
        className={
          heading === "h1"
            ? "text-2xl font-semibold tracking-tight"
            : "text-lg font-semibold tracking-tight"
        }
      >
        {course.title}
      </Heading>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {bands.map((band) => (
          <li key={band.level}>
            <Link
              href={bandPath(course.slug, band.level)}
              className="flex h-full items-center gap-3 rounded-2xl bg-card px-5 py-4 ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-semibold tracking-tight">
                  {levelLabel(course.levelScale, band.level)}
                </span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {band.topicCount} chủ đề · {band.wordCount} từ
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
