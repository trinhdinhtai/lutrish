import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../operator-shell";
import { LESSON_STATE_LABELS } from "../labels";
import { CreateLessonForm } from "../lesson-forms";

export const metadata: Metadata = {
  title: "Bộ bài nghe · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/luyen-chinh-ta/[bo]">["params"];

export default function DictationCollectionPage({
  params,
}: PageProps<"/quan-ly/luyen-chinh-ta/[bo]">) {
  return (
    <OperatorShell back={{ href: "/quan-ly/luyen-chinh-ta", label: "Luyện chính tả" }}>
      <Suspense fallback={<PageSkeleton />}>
        <Collection params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function Collection({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { bo } = await params;
  const collection = await operator.getDictationCollection(bo);
  if (!collection) notFound();
  const lessons = await operator.listDictationLessons(collection.id);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{collection.name}</h1>
        <p className="text-muted-foreground">
          Bài chính tả của bộ này, xếp theo trình độ. Bài mới bắt đầu là bản nháp; người học chưa thấy.
        </p>
        {operator.canGenerateDictationLessons ? (
          <Link
            href={`/quan-ly/luyen-chinh-ta/${collection.slug}/soan-bang-ai`}
            className={buttonVariants({ variant: "outline", className: "self-start" })}
          >
            <Sparkles />
            Soạn bài bằng AI
          </Link>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" disabled aria-describedby="ai-not-configured">
              <Sparkles />
              Soạn bài bằng AI
            </Button>
            <p id="ai-not-configured" className="text-sm text-muted-foreground">
              Chưa cấu hình AI nên chưa soạn bài bằng AI được. Bạn vẫn soạn tay được ở dưới.
            </p>
          </div>
        )}
      </section>
      {lessons.length === 0 ? (
        <p className="text-muted-foreground">Bộ này chưa có bài nào.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
          {lessons.map((lesson) => (
            <li key={lesson.id}>
              <Link
                href={`/quan-ly/luyen-chinh-ta/${collection.slug}/${lesson.id}`}
                className="flex items-center gap-4 rounded-xl px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="w-8 text-sm font-medium text-muted-foreground">{lesson.level}</span>
                <span className="flex-1 font-medium">{lesson.title}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{lesson.lineCount} câu</span>
                <Badge variant={lesson.state === "draft" ? "outline" : "secondary"}>
                  {LESSON_STATE_LABELS[lesson.state]}
                </Badge>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <CreateLessonForm collectionId={collection.id} />
    </>
  );
}
