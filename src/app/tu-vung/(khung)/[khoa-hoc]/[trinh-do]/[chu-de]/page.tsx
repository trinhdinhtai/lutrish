import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { learnPath } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]">;

/**
 * A Deck has no page of its own: its Topic card on the level page opens
 * the choice of how to learn it. Links to the Deck go to its Learn Session.
 */
export default function DeckPage({ params }: Props) {
  return (
    <Suspense>
      <SendOn params={params} />
    </Suspense>
  );
}

async function SendOn({ params }: { params: Props["params"] }): Promise<null> {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  const found = await deckAt(course, level, topic);
  if (!found) notFound();
  redirect(learnPath(found.deck));
}
