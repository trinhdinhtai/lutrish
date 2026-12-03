import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { CourseBands } from "../course-bands";
import { BandsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/[khoa-hoc]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await core.getCourse((await params)["khoa-hoc"]);
  return { title: `${course?.title ?? "Khoá học"} · Lutrish` };
}

export default function CoursePage({ params }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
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
      <Suspense fallback={<BandsSkeleton />}>
        <Bands params={params} />
      </Suspense>
    </div>
  );
}

/** The Course's levels that have published Decks. */
async function Bands({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { "khoa-hoc": slug } = await params;
  const [course, decks, learned, inProgress] = await Promise.all([
    core.getCourse(slug),
    core.listCuratedDecks({ course: slug }),
    core.learnedWordCounts(learner.id, { course: slug }),
    core.decksInProgress(learner.id),
  ]);
  if (!course || decks.length === 0) notFound();
  const learnerDecks = { learned, studying: new Set(inProgress.map((d) => d.slug)) };
  return <CourseBands course={course} decks={decks} learner={learnerDecks} heading="h1" />;
}
