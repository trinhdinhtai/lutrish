/**
 * A Word's Definition, English above its Vietnamese translation, as the
 * back of a Card shows it under the meaning: aligned left, with a teal rule
 * that sets it apart from the example below. Nothing when the Word has none.
 */
export function WordDefinition({
  word,
}: {
  word: { definition: string; definitionTranslation: string };
}) {
  if (!word.definition && !word.definitionTranslation) return null;
  return (
    <div className="flex w-full flex-col gap-1 border-l-2 border-primary py-0.5 pl-3 text-left">
      {word.definition && <p lang="en">{word.definition}</p>}
      {word.definitionTranslation && (
        <p className="text-sm text-muted-foreground">{word.definitionTranslation}</p>
      )}
    </div>
  );
}
