import { MY_LISTS, VOCABULARY, VocabularyBar, VocabularyBreadcrumb } from "../vocabulary-breadcrumb";

/** Từ vựng › Từ vựng của tôi. */
export default function MyListsBar() {
  return (
    <VocabularyBar>
      <VocabularyBreadcrumb trail={[VOCABULARY, MY_LISTS]} />
    </VocabularyBar>
  );
}
