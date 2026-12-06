import { Suspense } from "react";
import { requireLearner } from "@/server/session";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { wordListPath } from "@/app/tu-vung-labels";
import {
  BreadcrumbSkeleton,
  MY_LISTS,
  VOCABULARY,
  VocabularyBar,
  VocabularyBreadcrumb,
} from "../../vocabulary-breadcrumb";

type Props = PageProps<"/tu-vung/cua-toi/[danh-sach]">;

/** Từ vựng › Từ vựng của tôi › the list. */
export default function WordListBar({ params }: Props) {
  return (
    <VocabularyBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <WordListTrail params={params} />
      </Suspense>
    </VocabularyBar>
  );
}

async function WordListTrail({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const list = await wordListOf(learner.id, (await params)["danh-sach"]);
  // The page itself answers a list that is not the Learner's with its not-found page.
  if (!list) return null;
  return (
    <VocabularyBreadcrumb
      trail={[VOCABULARY, MY_LISTS, { label: list.name, href: wordListPath(list) }]}
    />
  );
}
