import { DICTATION, PageBar, PageTrail } from "../page-trail";

/** Luyện chính tả itself, the top of the trail below it. */
export default function DictationRootBar() {
  return (
    <PageBar>
      <PageTrail trail={[DICTATION]} />
    </PageBar>
  );
}
