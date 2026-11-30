import { asc } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";

export type Topic = { id: string; name: string };

export function topics({ db }: CoreDeps) {
  return {
    /** The shared Topics, by name. */
    async listTopics(): Promise<Topic[]> {
      return db
        .select({ id: schema.topic.id, name: schema.topic.name })
        .from(schema.topic)
        .orderBy(asc(schema.topic.name));
    },
  };
}
