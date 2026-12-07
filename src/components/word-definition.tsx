/**
 * A Word's Definition, English above its Vietnamese translation, as the
 * back of a Card shows it under the meaning. Nothing when the Word has none.
 */
export function WordDefinition({
  word,
}: {
  word: { definition: string; definitionTranslation: string };
}) {
  if (!word.definition && !word.definitionTranslation) return null;
  return (
    <div className="flex flex-col gap-1 text-balance">
      {word.definition && <p lang="en">{word.definition}</p>}
      {word.definitionTranslation && (
        <p className="text-sm text-muted-foreground">{word.definitionTranslation}</p>
      )}
    </div>
  );
}
