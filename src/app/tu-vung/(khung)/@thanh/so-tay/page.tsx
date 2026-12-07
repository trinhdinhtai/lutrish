import { MY_LISTS, VOCABULARY, VocabularyBar, VocabularyBreadcrumb } from "../vocabulary-breadcrumb";

/** Từ vựng › Sổ tay từ vựng. */
export default function MyListsBar() {
  return (
    <VocabularyBar>
      <VocabularyBreadcrumb trail={[VOCABULARY, MY_LISTS]} />
    </VocabularyBar>
  );
}
