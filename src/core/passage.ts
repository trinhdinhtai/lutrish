import { asc, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import type { Topic } from "./topic";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const LENGTHS = ["short", "medium", "long"] as const;

export type Level = (typeof LEVELS)[number];
export type Length = (typeof LENGTHS)[number];
export type PassageState = "draft" | "published" | "hidden";

/** A Passage with both sides, Sentence by Sentence. */
export type Passage = {
  id: string;
  level: Level;
  length: Length;
  topic: Topic;
  state: PassageState;
  english: string[];
  vietnamese: string[];
};

/**
 * Splits a pasted text into Sentences: at each line break, and after a
 * full stop, question or exclamation mark followed by a space.
 */
function splitSentences(text: string): string[] {
  return text
    .normalize("NFC")
    .split(/\n+|(?<=[.!?…])\s+/)
    .map((piece) => piece.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

async function requireTopic(db: Db, topicId: string): Promise<void> {
  const [topic] = await db
    .select({ id: schema.topic.id })
    .from(schema.topic)
    .where(eq(schema.topic.id, topicId));
  if (!topic) throw new Error(`No Topic "${topicId}"`);
}

/** Passage actions only an Operator may take. Reached through asOperator. */
export function passageEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * Creates a draft Passage from an English and a Vietnamese text, each
     * split into Sentences. Returns its id.
     */
    async createPassage(input: {
      level: Level;
      length: Length;
      topicId: string;
      english: string;
      vietnamese: string;
    }): Promise<string> {
      await requireTopic(db, input.topicId);
      return db.transaction(async (tx) => {
        const [created] = await tx
          .insert(schema.passage)
          .values({
            level: input.level,
            length: input.length,
            topicId: input.topicId,
            state: "draft",
            source: "operator",
            createdAt: clock.now(),
          })
          .returning({ id: schema.passage.id });
        await writeSides(tx, created.id, {
          english: splitSentences(input.english),
          vietnamese: splitSentences(input.vietnamese),
        });
        return created.id;
      });
    },

    /** The Passage `id` with both sides, or null when there is none. */
    async getPassage(id: string): Promise<Passage | null> {
      const [row] = await db
        .select({
          id: schema.passage.id,
          level: schema.passage.level,
          length: schema.passage.length,
          state: schema.passage.state,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
        })
        .from(schema.passage)
        .innerJoin(schema.topic, eq(schema.topic.id, schema.passage.topicId))
        .where(eq(schema.passage.id, id));
      if (!row) return null;

      const { topicId, topicName, ...passage } = row;
      return {
        ...passage,
        topic: { id: topicId, name: topicName },
        ...(await readSides(db, id)),
      };
    },
  };
}

type Sides = { english: string[]; vietnamese: string[] };

async function readSides(db: Db, passageId: string): Promise<Sides> {
  const rows = await db
    .select({
      english: schema.sentence.english,
      vietnamese: schema.sentence.vietnamese,
    })
    .from(schema.sentence)
    .where(eq(schema.sentence.passageId, passageId))
    .orderBy(asc(schema.sentence.position));
  return {
    english: rows.flatMap((r) => (r.english === null ? [] : [r.english])),
    vietnamese: rows.flatMap((r) =>
      r.vietnamese === null ? [] : [r.vietnamese],
    ),
  };
}

/** Replaces a draft's Sentences with `sides`, paired by position. */
async function writeSides(db: Db, passageId: string, sides: Sides) {
  await db
    .delete(schema.sentence)
    .where(eq(schema.sentence.passageId, passageId));
  const count = Math.max(sides.english.length, sides.vietnamese.length);
  if (count === 0) return;
  await db.insert(schema.sentence).values(
    Array.from({ length: count }, (_, position) => ({
      passageId,
      position,
      english: sides.english[position] ?? null,
      vietnamese: sides.vietnamese[position] ?? null,
    })),
  );
}
