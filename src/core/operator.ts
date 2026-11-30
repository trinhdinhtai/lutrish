import { eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { curatedDeckEditing, curatedDecks } from "./curated-deck";
import { passageEditing } from "./passage";
import { passageGeneration } from "./passage-generation";
import { topicEditing, topics } from "./topic";

/** Thrown when someone who is not an Operator asks for an Operator action. */
export class NotOperatorError extends Error {
  constructor() {
    super("Only an Operator can do this");
    this.name = "NotOperatorError";
  }
}

export function operators(deps: CoreDeps) {
  const { db } = deps;
  return {
    /**
     * The actions only an Operator may take, for the account `userId`.
     * Throws NotOperatorError for anyone else. Operator-only actions are
     * added here and never to the core itself, so they all go through this
     * check. (Listing Curated Decks and Topics is open to Learners too.)
     */
    async asOperator(userId: string) {
      const [account] = await db
        .select({ isOperator: schema.user.isOperator })
        .from(schema.user)
        .where(eq(schema.user.id, userId));
      if (!account?.isOperator) throw new NotOperatorError();

      const { listCuratedDecks } = curatedDecks(deps);
      const { listTopics } = topics(deps);
      return {
        /** Every Curated Deck with its Topic and Words still in use, by title. */
        listCuratedDecks,
        /** The shared Topics, by name. */
        listTopics,
        ...curatedDeckEditing(deps),
        ...topicEditing(deps),
        ...passageEditing(deps),
        ...passageGeneration(deps),
      };
    },
  };
}

/**
 * Turns the Operator flag on or off for the account with `email`, whatever
 * its case. Returns false when there is no such account. Kept off the core
 * so the app cannot call it: only scripts/set-operator.ts does.
 */
export async function setOperator(
  db: Db,
  email: string,
  isOperator: boolean,
): Promise<boolean> {
  const updated = await db
    .update(schema.user)
    .set({ isOperator })
    .where(eq(sql`lower(${schema.user.email})`, email.toLowerCase()))
    .returning({ id: schema.user.id });
  return updated.length > 0;
}

export type Operator = Awaited<
  ReturnType<ReturnType<typeof operators>["asOperator"]>
>;
