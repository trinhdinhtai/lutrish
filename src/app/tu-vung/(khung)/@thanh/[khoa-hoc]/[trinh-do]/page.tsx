import { Suspense } from "react";
import { core } from "@/server/core";
import { bandPath, levelLabel, levelOfSlug } from "@/app/tu-vung-labels";
import {
  BreadcrumbSkeleton,
  courseCrumb,
  VOCABULARY,
  VocabularyBar,
  VocabularyBreadcrumb,
} from "../../vocabulary-breadcrumb";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]">;

/** Từ vựng › the Course › the level. */
export default function LevelBar({ params }: Props) {
  return (
    <VocabularyBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <LevelTrail params={params} />
      </Suspense>
    </VocabularyBar>
  );
}

async function LevelTrail({ params }: { params: Props["params"] }) {
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  // The page itself answers an unknown Course or level with its not-found page.
  if (!course || !level) return null;
  return (
    <VocabularyBreadcrumb
      trail={[
        VOCABULARY,
        courseCrumb(course),
        { label: levelLabel(course.levelScale, level), href: bandPath(course.slug, level) },
      ]}
    />
  );
}
