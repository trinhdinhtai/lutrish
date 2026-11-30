import { and, asc, count, eq, isNull } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import type { Topic } from "./topic";
import {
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

/** How many Decks and Words an import created, updated or retired. */
export type ImportSummary = {
  decks: { created: number; updated: number };
  words: { created: number; updated: number; retired: number };
};

export type CuratedDeck = Omit<CuratedDeckSummary, "wordCount" | "topic"> & {
  words: CuratedWord[];
};

/** Whether `row` already holds every value in `fields`. */
function sameFields(row: Record<string, unknown>, fields: Record<string, unknown>) {
  return Object.entries(fields).every(([name, value]) => row[name] === value);
}

export function curatedDecks({ db, clock }: CoreDeps) {
  return {
    /** Creates or updates Curated Decks and their Words from deck files. */
    async importCuratedDecks(
      files: { source: string; content: unknown }[],
    ): Promise<ImportSummary> {
      const decks = parseCuratedDeckFiles(files);
      const now = clock.now();
      const summary: ImportSummary = {
        decks: { created: 0, updated: 0 },
        words: { created: 0, updated: 0, retired: 0 },
      };

      await db.transaction(async (tx) => {
        for (const input of decks) {
          const deckFields = {
            title: input.title,
            description: input.description,
          };
          let [deck] = await tx
            .select()
            .from(schema.deck)
            .where(
              and(
                eq(schema.deck.kind, "curated"),
                eq(schema.deck.slug, input.slug),
              ),
            );
          if (!deck) {
            [deck] = await tx
              .insert(schema.deck)
              .values({
                kind: "curated",
                slug: input.slug,
                ...deckFields,
                createdAt: now,
                updatedAt: now,
              })
              .returning();
            summary.decks.created++;
          } else if (!sameFields(deck, deckFields)) {
            summary.decks.updated++;
            await tx
              .update(schema.deck)
              .set({ ...deckFields, updatedAt: now })
              .where(eq(schema.deck.id, deck.id));
          }

          const existing = new Map(
            (
              await tx
                .select()
                .from(schema.word)
                .where(eq(schema.word.deckId, deck.id))
            ).map((w) => [w.key, w]),
          );

          for (const [position, { key, ...content }] of input.words.entries()) {
            const fields = { ...content, position, retiredAt: null };
            const current = existing.get(key);
            if (!current) {
              await tx.insert(schema.word).values({
                deckId: deck.id,
                key,
                ...fields,
                createdAt: now,
                updatedAt: now,
              });
              summary.words.created++;
            } else if (!sameFields(current, fields)) {
              summary.words.updated++;
              await tx
                .update(schema.word)
                .set({ ...fields, updatedAt: now })
                .where(eq(schema.word.id, current.id));
            }
          }

          // Removed Words are retired, not deleted: Learners' Cards and
          // review history point at them.
          const kept = new Set(input.words.map((w) => w.key));
          for (const current of existing.values()) {
            if (current.retiredAt || kept.has(current.key!)) continue;
            summary.words.retired++;
            await tx
              .update(schema.word)
              .set({ retiredAt: now, updatedAt: now })
              .where(eq(schema.word.id, current.id));
          }
        }
      });

      return summary;
    },

    /** Curated Decks with their number of Words still in use, by title. */
    async listCuratedDecks(): Promise<CuratedDeckSummary[]> {
      const rows = await db
        .select({
          slug: schema.deck.slug,
          title: schema.deck.title,
          description: schema.deck.description,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
          wordCount: count(schema.word.id),
        })
        .from(schema.deck)
        .leftJoin(schema.topic, eq(schema.topic.id, schema.deck.topicId))
        .leftJoin(
          schema.word,
          and(
            eq(schema.word.deckId, schema.deck.id),
            isNull(schema.word.retiredAt),
          ),
        )
        .where(eq(schema.deck.kind, "curated"))
        .groupBy(schema.deck.id, schema.topic.id)
        .orderBy(asc(schema.deck.title));
      return rows.map(({ topicId, topicName, slug, ...deck }) => ({
        ...deck,
        slug: slug!,
        topic: topicId ? { id: topicId, name: topicName! } : null,
      }));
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
