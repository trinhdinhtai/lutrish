/** Postgres' code for a broken unique constraint. */
const UNIQUE_VIOLATION = "23505";

/** Whether `error`, or an error it wraps, is a broken unique constraint. */
export function isUniqueViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ((e as { code?: unknown }).code === UNIQUE_VIOLATION) return true;
  }
  return false;
}
