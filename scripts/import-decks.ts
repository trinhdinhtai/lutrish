/**
 * Imports every Curated Deck file in content/decks/ into DATABASE_URL.
 * Only creates Decks that do not exist yet: see importCuratedDecks in
 * src/core/curated-deck.ts.
 *
 *   pnpm db:import-decks
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore, CuratedDeckValidationError } from "@/core";
import * as schema from "@/db/schema";

const DECKS_DIR = path.join(process.cwd(), "content", "decks");

async function readDeckFiles() {
  const names = (await readdir(DECKS_DIR))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const problems: string[] = [];
  const files: { source: string; content: unknown }[] = [];
  for (const name of names) {
    const source = `content/decks/${name}`;
    try {
      files.push({
        source,
        content: JSON.parse(await readFile(path.join(DECKS_DIR, name), "utf8")),
      });
    } catch (error) {
      problems.push(`${source}: ${(error as Error).message}`);
    }
  }
  if (problems.length > 0) throw new CuratedDeckValidationError(problems);
  return files;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const files = await readDeckFiles();

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({
      db: drizzle({ client, schema }),
      clock: { now: () => new Date() },
    });
    const { decks, words } = await core.importCuratedDecks(files);
    const skipped = decks.skipped.length
      ? ` (already exist: ${decks.skipped.join(", ")})`
      : "";
    console.log(
      `Imported ${files.length} deck file(s).\n` +
        `  Decks: ${decks.created} created, ${decks.skipped.length} skipped${skipped}\n` +
        `  Words: ${words.created} created, ${words.reused} reused from the Word Library`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  if (error instanceof CuratedDeckValidationError) {
    console.error(`Nothing imported. Fix these problems:\n${error.problems.map((p) => `  ${p}`).join("\n")}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
