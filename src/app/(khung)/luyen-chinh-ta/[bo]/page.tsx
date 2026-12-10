import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationCard } from "../dictation-card";
import { lessonDetail } from "../labels";

type Props = PageProps<"/luyen-chinh-ta/[bo]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = await core.dictationCollection((await params).bo);
  return { title: `${collection?.name ?? "Bộ bài nghe"} · Luyện chính tả · Flumii` };
}

export default function DictationCollectionPage({ params }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Collection params={params} />
      </Suspense>
    </div>
  );
}

/** The Collection's published lessons, easiest level first. */
async function Collection({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { bo } = await params;
  const [collection, lessons] = await Promise.all([
    core.dictationCollection(bo),
    core.dictationLessons(learner.id, bo),
  ]);
  if (!collection || !lessons) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{collection.name}</h1>
      {lessons.length === 0 ? (
        <p className="text-muted-foreground">Bộ này chưa có bài nào. Hãy thử một bộ khác nhé.</p>
      ) : (
        <ul className={TOPIC_GRID}>
          {lessons.map(({ id, title, level, ...progress }) => (
            <li key={id}>
              <DictationCard
                href={`/luyen-chinh-ta/${collection.slug}/${id}`}
                title={title}
                detail={lessonDetail(progress)}
                badge={
                  <Badge variant="secondary">
                    <span className="sr-only">Trình độ </span>
                    {level}
                  </Badge>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
