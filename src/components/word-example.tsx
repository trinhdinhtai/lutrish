import { markTerm } from "@/lib/example-term";

/**
 * A Word's example sentence with the Word in bold, underlined in teal
 * wherever it appears, so it reads as a mark, not a link.
 */
export function WordExample({ word }: { word: { example: string; term: string } }) {
  return markTerm(word.example, word.term).map((part, i) =>
    part.term ? (
      <mark key={i} className="bg-transparent font-semibold text-inherit underline decoration-primary decoration-2 underline-offset-4">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}

/** The Word in its example sentence, with the sentence in Vietnamese, in a box. */
export function ExampleBox({
  word,
}: {
  word: { example: string; term: string; exampleTranslation: string };
}) {
  return (
    <div className="w-full rounded-2xl bg-muted/60 px-4 py-3 text-left">
      <p lang="en" className="font-medium">
        <WordExample word={word} />
      </p>
      <p className="text-sm text-muted-foreground">{word.exampleTranslation}</p>
    </div>
  );
}
