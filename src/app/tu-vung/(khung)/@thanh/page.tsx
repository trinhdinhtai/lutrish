import { VOCABULARY, VocabularyBar, VocabularyBreadcrumb } from "./vocabulary-breadcrumb";

/** Từ vựng itself, the top of every trail below it. */
export default function VocabularyRootBar() {
  return (
    <VocabularyBar>
      <VocabularyBreadcrumb trail={[VOCABULARY]} />
    </VocabularyBar>
  );
}
