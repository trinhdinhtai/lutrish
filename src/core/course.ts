import { asc } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";

/**
 * The level scales a Course can use, with the labels its Curated Decks may
 * carry, from easiest: CEFR, IELTS bands and TOEIC (Listening & Reading)
 * score ranges.
 */
export const LEVEL_SCALES = {
  cefr: ["A1", "A2", "B1", "B2", "C1", "C2"],
  ielts: ["4.0-4.5", "5.0-5.5", "6.0-6.5", "7.0-7.5", "8.0-9.0"],
  toeic: ["10-215", "220-465", "470-725", "730-855", "860-990"],
} as const;

export type LevelScale = keyof typeof LEVEL_SCALES;

export type Course = {
  slug: string;
  title: string;
  levelScale: LevelScale;
  /** The level labels of the Course's scale, from easiest. */
  levels: readonly string[];
};

export function courses({ db }: CoreDeps) {
  return {
    /** Every Course, in the order they were created. */
    async listCourses(): Promise<Course[]> {
      const rows = await db
        .select({
          slug: schema.course.slug,
          title: schema.course.title,
          levelScale: schema.course.levelScale,
        })
        .from(schema.course)
        .orderBy(asc(schema.course.seq));
      return rows.map((c) => ({ ...c, levels: LEVEL_SCALES[c.levelScale] }));
    },
  };
}
