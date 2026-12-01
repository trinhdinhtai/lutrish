import { and, asc, count, eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import type { Topic } from "./topic";
import {
  normalizeTerm,
  parseCuratedDeckFiles,
  type CuratedWordInput,
} from "./curated-deck-file";

export type CuratedWord = CuratedWordInput & { id: string };

export type CuratedDeckSummary = {
  slug: string;
  title: string;
  description: string;
  topic: Topic | null;
  wordCount: number;
};

/**
 * What an import did: the Decks it created and the slugs it skipped because
 * the Deck already exists, and the Library Words it created or reused.
 */
export type ImportSummary = {
  decks: { created: number; skipped: string[] };
  words: { created: number; reused: number };
};

export type CuratedDeck = Omit<CuratedDeckSummary, "wordCount" | "topic"> & {
  words: CuratedWord[];
};

export function curatedDecks({ db, clock }: CoreDeps) {
  return {
    /**
     * Creates the Curated Decks of deck files that do not exist yet. A Deck
     * whose slug exists is skipped, since Decks are edited in the app (ADR
     * 0002). Each Word is the Library Word with the same term and part of
     * speech if there is one, as it is in the library; otherwise it is new.
     */
    async importCuratedDecks(
      files: { source: string; content: unknown }[],
    ): Promise<ImportSummary> {
      const decks = parseCuratedDeckFiles(files);
      const now = clock.now();
      const summary: ImportSummary = {
        decks: { created: 0, skipped: [] },
        words: { created: 0, reused: 0 },
      };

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
            .onConflictDoNothing({ target: schema.deck.slug })
            .returning({ id: schema.deck.id });
          if (!deck) {
            summary.decks.skipped.push(input.slug);
            continue;
          }
          summary.decks.created++;

          for (const [position, content] of input.words.entries()) {
            const term = normalizeTerm(content.term);
            let [word] = await tx
              .select({ id: schema.word.id })
              .from(schema.word)
              .where(
                and(
                  eq(sql`lower(${schema.word.term})`, term.toLowerCase()),
                  eq(schema.word.partOfSpeech, content.partOfSpeech),
                ),
              );
            if (word) {
              summary.words.reused++;
            } else {
              [word] = await tx
                .insert(schema.word)
                .values({ ...content, term, createdAt: now, updatedAt: now })
                .returning({ id: schema.word.id });
              summary.words.created++;
            }
            await tx
              .insert(schema.deckWord)
              .values({ deckId: deck.id, wordId: word.id, position });
          }
        }
      });

      return summary;
    },

    /** Curated Decks with their number of Words, by title. */
    async listCuratedDecks(): Promise<CuratedDeckSummary[]> {
      const rows = await db
        .select({
          slug: schema.deck.slug,
          title: schema.deck.title,
          description: schema.deck.description,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
          wordCount: count(schema.deckWord.wordId),
        })
        .from(schema.deck)
        .leftJoin(schema.topic, eq(schema.topic.id, schema.deck.topicId))
        .leftJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .where(eq(schema.deck.kind, "curated"))
        .groupBy(schema.deck.id, schema.topic.id)
        .orderBy(asc(schema.deck.title));
      return rows.map(({ topicId, topicName, slug, ...deck }) => ({
        ...deck,
        slug: slug!,
        topic: topicId ? { id: topicId, name: topicName! } : null,
      }));
    },

    /** A Curated Deck with its Words, in Deck order. */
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
          term: schema.word.term,
          partOfSpeech: schema.word.partOfSpeech,
          meaning: schema.word.meaning,
          ipa: schema.word.ipa,
          example: schema.word.example,
          exampleTranslation: schema.word.exampleTranslation,
        })
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .where(eq(schema.deckWord.deckId, deck.id))
        .orderBy(asc(schema.deckWord.position));

      return {
        slug,
        title: deck.title,
        description: deck.description,
        words,
      };
    },
  };
}

/**
 * Curated Deck actions only an Operator may take. Reached through asOperator.
 */
export function curatedDeckEditing({ db, clock }: CoreDeps) {
  return {
    /** Gives the Curated Deck `slug` the Topic `topicId`, replacing any other. */
    async setCuratedDeckTopic(slug: string, topicId: string): Promise<void> {
      const [topic] = await db
        .select({ id: schema.topic.id })
        .from(schema.topic)
        .where(eq(schema.topic.id, topicId));
      if (!topic) throw new Error(`No Topic "${topicId}"`);

      const updated = await db
        .update(schema.deck)
        .set({ topicId, updatedAt: clock.now() })
        .where(
          and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)),
        )
        .returning({ id: schema.deck.id });
      if (updated.length === 0) throw new Error(`No Curated Deck "${slug}"`);
    },
  };
}
