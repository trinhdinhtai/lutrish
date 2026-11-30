import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";
import { createCore, type Clock } from ".";
import { setOperator } from "./operator";

/** A clock tests can move forward. */
export type TestClock = Clock & { set(date: Date): void };

function createTestClock(start: Date): TestClock {
  let current = start;
  return {
    now: () => new Date(current),
    set: (date) => {
      current = date;
    },
  };
}

/**
 * The core wired to an in-memory PGlite database migrated with the real
 * Drizzle migrations, plus an injectable clock.
 */
export async function createTestCore({ now }: { now: Date }) {
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  const clock = createTestClock(now);

  /** Stands in for Better Auth creating a user on first sign-in. */
  async function signUp(email: string) {
    const id = randomUUID();
    await db.insert(schema.user).values({ id, email, name: email });
    return id;
  }

  /** Stands in for the Learner choosing their timezone in settings. */
  async function setTimezone(learnerId: string, timezone: string) {
    await db
      .update(schema.learner)
      .set({ timezone })
      .where(eq(schema.learner.id, learnerId));
  }

  /** Stands in for scripts/set-operator.ts. */
  const setOperatorFlag = (email: string, isOperator: boolean) =>
    setOperator(db, email, isOperator);

  return {
    core: createCore({ db, clock }),
    clock,
    signUp,
    setTimezone,
    setOperator: setOperatorFlag,
  };
}
