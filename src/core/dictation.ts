import { and, asc, count, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import type { AcceptedSpelling } from "./dictation-lesson";
import { readProgress, type DictationProgress } from "./dictation-run";
import type { Level } from "./passage";

/** A Dictation Collection as a Learner picks one. */
export type DictationCollectionToStudy = {
  slug: string;
  name: string;
  /** Its published Dictation Lessons. */
  lessonCount: number;
};

export type DictationLessonToStudy = {
  id: string;
  title: string;
  level: Level;
  lineCount: number;
};

/** A Dictation Line to hear and type. */
export type DictationLineToStudy = {
  position: number;
  english: string;
  vietnamese: string;
  /** Proper names hard to spell, offered as they are written in the line. */
  nameHints: string[];
  acceptedSpellings: AcceptedSpelling[];
  /** The URL of the line said in the Learner's accent. */
  audio: string;
};

export type OpenedDictationLesson = {
  id: string;
  title: string;
  level: Level;
  collection: { slug: string; name: string };
  lines: DictationLineToStudy[];
  progress: DictationProgress;
  /** The published lesson after it in its Collection, or null for the last. */
  nextLessonId: string | null;
};

/** A Collection's lessons as Learners go through them: easiest level first, then oldest first. */
const LESSON_ORDER = [
  asc(schema.dictationLesson.level),
  asc(schema.dictationLesson.createdAt),
  asc(schema.dictationLesson.id),
];

/** Dictation as a Learner meets it: only published Dictation Lessons exist here. */
export function dictations({ db }: Pick<CoreDeps, "db">) {
  return {
    /** Every Dictation Collection in the Operators' order, empty ones too. */
    async dictationCollections(): Promise<DictationCollectionToStudy[]> {
      return db
        .select({
          slug: schema.dictationCollection.slug,
          name: schema.dictationCollection.name,
          lessonCount: count(schema.dictationLesson.id),
        })
        .from(schema.dictationCollection)
        .leftJoin(
          schema.dictationLesson,
          and(
            eq(schema.dictationLesson.collectionId, schema.dictationCollection.id),
            eq(schema.dictationLesson.state, "published"),
          ),
        )
        .groupBy(schema.dictationCollection.id)
        .orderBy(asc(schema.dictationCollection.position), asc(schema.dictationCollection.createdAt));
    },

    /**
     * The Dictation Collection `slug` with its lessons, easiest level first,
     * then oldest first, or null when there is none.
     */
    async dictationCollection(
      slug: string,
    ): Promise<{ slug: string; name: string; lessons: DictationLessonToStudy[] } | null> {
      const [collection] = await db
        .select({
          id: schema.dictationCollection.id,
          slug: schema.dictationCollection.slug,
          name: schema.dictationCollection.name,
        })
        .from(schema.dictationCollection)
        .where(eq(schema.dictationCollection.slug, slug));
      if (!collection) return null;

      const lessons = await db
        .select({
          id: schema.dictationLesson.id,
          title: schema.dictationLesson.title,
          level: schema.dictationLesson.level,
          lineCount: count(schema.dictationLine.id),
        })
        .from(schema.dictationLesson)
        .innerJoin(schema.dictationLine, eq(schema.dictationLine.lessonId, schema.dictationLesson.id))
        .where(
          and(
            eq(schema.dictationLesson.collectionId, collection.id),
            eq(schema.dictationLesson.state, "published"),
          ),
        )
        .groupBy(schema.dictationLesson.id)
        .orderBy(...LESSON_ORDER);
      return { slug: collection.slug, name: collection.name, lessons };
    },

    /**
     * The Dictation Lesson `lessonId` with its lines in order, said in the
     * Learner's accent, and where the Learner is in it, or null unless it is
     * published.
     */
    async openDictationLesson(learnerId: string, lessonId: string): Promise<OpenedDictationLesson | null> {
      const [lesson] = await db
        .select({
          id: schema.dictationLesson.id,
          title: schema.dictationLesson.title,
          level: schema.dictationLesson.level,
          collection: {
            slug: schema.dictationCollection.slug,
            name: schema.dictationCollection.name,
          },
          collectionId: schema.dictationLesson.collectionId,
          accent: schema.learner.accent,
        })
        .from(schema.dictationLesson)
        .innerJoin(
          schema.dictationCollection,
          eq(schema.dictationCollection.id, schema.dictationLesson.collectionId),
        )
        .innerJoin(schema.learner, eq(schema.learner.id, learnerId))
        .where(and(eq(schema.dictationLesson.id, lessonId), eq(schema.dictationLesson.state, "published")));
      if (!lesson) return null;

      const { accent, collectionId, ...opened } = lesson;
      const lines = await db
        .select({
          position: schema.dictationLine.position,
          english: schema.dictationLine.english,
          vietnamese: schema.dictationLine.vietnamese,
          nameHints: schema.dictationLine.nameHints,
          acceptedSpellings: schema.dictationLine.acceptedSpellings,
          audio: accent === "uk" ? schema.dictationLine.audioUk : schema.dictationLine.audioUs,
        })
        .from(schema.dictationLine)
        .where(eq(schema.dictationLine.lessonId, lessonId))
        .orderBy(asc(schema.dictationLine.position));
      return {
        ...opened,
        lines: lines.map((line) => {
          // Publishing requires it, and published lines do not change.
          if (line.audio === null) throw new Error(`No ${accent} audio for line ${line.position} of "${lessonId}"`);
          return { ...line, audio: line.audio };
        }),
        progress: await readProgress(db, learnerId, lessonId),
        nextLessonId: await nextLessonId(db, collectionId, lessonId),
      };
    },
  };
}

/** The published lesson after `lessonId` in the Dictation Collection, or null for its last. */
async function nextLessonId(db: Db, collectionId: string, lessonId: string): Promise<string | null> {
  const lessons = await db
    .select({ id: schema.dictationLesson.id })
    .from(schema.dictationLesson)
    .where(and(eq(schema.dictationLesson.collectionId, collectionId), eq(schema.dictationLesson.state, "published")))
    .orderBy(...LESSON_ORDER);
  return lessons.at(lessons.findIndex(({ id }) => id === lessonId) + 1)?.id ?? null;
}
