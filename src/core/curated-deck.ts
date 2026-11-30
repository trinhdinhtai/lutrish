import { and, asc, count, eq, isNull } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";

/** One Curated Deck file as the operator writes it. */
export type CuratedDeckFile = {
  slug: string;
  title: string;
  description: string;
  words: CuratedWordInput[];
};

export type CuratedWordInput = {
  key: string;
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipa: string;
  example: string;
  exampleTranslation: string;
};

export type CuratedWord = CuratedWordInput & { id: string };

export type CuratedDeckSummary = {
  slug: string;
  title: string;
  description: string;
  wordCount: number;
};

export type CuratedDeck = Omit<CuratedDeckSummary, "wordCount"> & {
  words: CuratedWord[];
};

export function curatedDecks({ db, clock }: CoreDeps) {
  return {
    /** Creates or updates Curated Decks and their Words from deck files. */
    async importCuratedDecks(
      files: { source: string; content: unknown }[],
    ): Promise<void> {
      const decks = files.map((f) => f.content as CuratedDeckFile);
      const now = clock.now();

      await db.transaction(async (tx) => {
        for (const input of decks) {
          const [deck] = await tx
            .insert(schema.deck)
            .values({
              kind: "curated",
              slug: input.slug,
              title: input.title,
              description: input.description,
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          await tx.insert(schema.word).values(
            input.words.map((w, position) => ({
              ...w,
              deckId: deck.id,
              position,
              createdAt: now,
              updatedAt: now,
            })),
          );
        }
      });
    },

    /** Curated Decks with their number of Words still in use, by title. */
    async listCuratedDecks(): Promise<CuratedDeckSummary[]> {
      return db
        .select({
          slug: schema.deck.slug,
          title: schema.deck.title,
          description: schema.deck.description,
          wordCount: count(schema.word.id),
        })
        .from(schema.deck)
        .leftJoin(
          schema.word,
          and(
            eq(schema.word.deckId, schema.deck.id),
            isNull(schema.word.retiredAt),
          ),
        )
        .where(eq(schema.deck.kind, "curated"))
        .groupBy(schema.deck.id)
        .orderBy(asc(schema.deck.title)) as Promise<CuratedDeckSummary[]>;
    },

    /** A Curated Deck with its Words still in use, in file order. */
    async getCuratedDeck(slug: string): Promise<CuratedDeck | null> {
      const [deck] = await db
        .select()
        .from(schema.deck)
        .where(
          and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)),
        );
      if (!deck) return null;

      const words = await db
        .select({
          id: schema.word.id,
          key: schema.word.key,
          term: schema.word.term,
          partOfSpeech: schema.word.partOfSpeech,
          meaning: schema.word.meaning,
          ipa: schema.word.ipa,
          example: schema.word.example,
          exampleTranslation: schema.word.exampleTranslation,
        })
        .from(schema.word)
        .where(
          and(eq(schema.word.deckId, deck.id), isNull(schema.word.retiredAt)),
        )
        .orderBy(asc(schema.word.position));

      return {
        slug,
        title: deck.title,
        description: deck.description,
        words: words as CuratedWord[],
      };
    },
  };
}
