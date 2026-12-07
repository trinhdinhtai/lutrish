// No database here, so client components may import it.

/** What a Learner without a name is called to others. */
export const NAMELESS_LEARNER = "Người học Lutrish";

/**
 * What other Learners see a Learner called: their name, trimmed, or
 * NAMELESS_LEARNER when it is blank. Never their email.
 */
export function learnerDisplayName(name: string) {
  return name.trim() || NAMELESS_LEARNER;
}
