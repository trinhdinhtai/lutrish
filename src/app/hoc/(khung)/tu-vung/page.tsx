import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { levelLabel } from "@/app/hoc/tu-vung/labels";

export const metadata: Metadata = { title: "Từ vựng · Lutrish" };

export default function VocabularyPage() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Từ vựng</h1>
        <p className="text-muted-foreground">
          Chọn một khoá học theo mục tiêu của bạn, rồi mở một bộ từ để xem các từ trong đó.
        </p>
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <CourseList />
      </Suspense>
    </div>
  );
}

async function CourseList() {
  await requireLearner();
  const [courses, decks] = await Promise.all([
    core.listCourses(),
    core.listCuratedDecks(),
  ]);

  if (courses.length === 0) {
    return <p className="text-muted-foreground">Chưa có khoá học nào.</p>;
  }

  return (
    <section aria-labelledby="khoa-hoc" className="flex flex-col gap-3">
      <h2 id="khoa-hoc" className="font-medium">
        Khoá học
      </h2>
      <ul className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
        {courses.map((course) => {
          const courseDecks = decks.filter((d) => d.course.slug === course.slug);
          const first = course.levels[0];
          const last = course.levels.at(-1)!;
          return (
            <li key={course.slug}>
              <Link
                href={`/hoc/tu-vung/${course.slug}`}
                className="flex items-center gap-4 rounded-2xl px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="font-medium">{course.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {courseDecks.length} bộ từ · Trình độ{" "}
                    {levelLabel(course.levelScale, first)} đến{" "}
                    {levelLabel(course.levelScale, last)}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
