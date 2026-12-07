/**
 * Writes with Gemini the Definition every Library Word is missing, in
 * English and in Vietnamese (#152). Safe to stop and run again: Words that
 * have a Definition are skipped, and each batch is saved as it comes back.
 *
 *   pnpm definitions:fill files [--limit N] [--batch N]
 *     Fills the Curated Deck files in content/decks/, keeping their format.
 *     A Word listed by several Decks is asked about once and gets the same
 *     Definition in each; one a Deck has already is copied to the others.
 *
 *   pnpm definitions:fill db [--limit N] [--batch N]
 *     Fills the Library Words in DATABASE_URL, since an import never
 *     rewrites a Word the library has: first with the Definitions the deck
 *     files have, then with Gemini for the rest. Personal Words are never
 *     touched.
 *
 * --limit asks Gemini about only the first N Words, to check the output
 * first; --limit 0 only copies what the deck files have.
 */
import "dotenv/config";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  createCore,
  deckFileWord,
  DEFINITION_BATCH_SIZE,
  sameWordKey,
  wordFromDeckFile,
  writeDefinitionsInBatches,
  type DeckFileWord,
  type Definition,
  type DefinitionRequest,
  type DefinitionRun,
  type DefinitionWriter,
  type LibraryWordInput,
} from "@/core";
import * as schema from "@/db/schema";
import { createGeminiDefinitionWriter } from "@/server/gemini-definition-writer";

/**
 * A Curated Deck file as read, with its Words as LibraryWordInput, to write
 * back in the same format.
 */
type DeckFile = {
  file: string;
  crlf: boolean;
  content: { words: LibraryWordInput[] };
};

const DECKS = path.join(process.cwd(), "content", "decks");

function readDecks(): DeckFile[] {
  return readdirSync(DECKS, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const file = path.join(DECKS, name);
      const text = readFileSync(file, "utf8");
      const content = JSON.parse(text) as { words: DeckFileWord[] };
      return {
        file,
        crlf: text.includes("\r\n"),
        content: { ...content, words: content.words.map(wordFromDeckFile) },
      };
    });
}

/** Writes `deck` as the files are written: two-space JSON, ending in a newline. */
function writeDeck({ file, crlf, content }: DeckFile) {
  const deck = { ...content, words: content.words.map(deckFileWord) };
  const text = `${JSON.stringify(deck, null, 2)}\n`;
  writeFileSync(file, crlf ? text.replaceAll("\n", "\r\n") : text);
}

const hasDefinition = (w: LibraryWordInput) => Boolean(w.definition && w.definitionTranslation);

async function fillFiles(writer: DefinitionWriter, limit: number, batchSize: number) {
  const decks = readDecks();
  /** Each Word, by sameWordKey, with every place it is listed. */
  const words = new Map<string, { word: LibraryWordInput; deck: DeckFile }[]>();
  for (const deck of decks) {
    for (const word of deck.content.words) {
      const key = sameWordKey(word.term, word.partOfSpeech);
      words.set(key, [...(words.get(key) ?? []), { word, deck }]);
    }
  }

  /** Gives every listing of `key` `definition`, and saves the files it changed. */
  function save(definitions: Map<string, Definition>) {
    const changed = new Set<DeckFile>();
    for (const [key, definition] of definitions) {
      for (const { word, deck } of words.get(key)!) {
        if (hasDefinition(word)) continue;
        Object.assign(word, definition);
        changed.add(deck);
      }
    }
    changed.forEach(writeDeck);
  }

  const copied = new Map<string, Definition>();
  const requests: DefinitionRequest[] = [];
  for (const [key, listings] of words) {
    const known = listings.find(({ word }) => hasDefinition(word))?.word;
    if (known) {
      if (listings.some(({ word }) => !hasDefinition(word))) {
        copied.set(key, {
          definition: known.definition!,
          definitionTranslation: known.definitionTranslation!,
        });
      }
      continue;
    }
    const { word } = listings[0];
    requests.push({ key, ...word });
  }
  save(copied);
  const asked = requests.slice(0, limit);
  console.log(
    `${words.size} Words in ${decks.length} deck files: ${copied.size} copied from another Deck, ` +
      `${requests.length} to write, asking about ${asked.length}.`,
  );
  return writeDefinitionsInBatches(writer, asked, save, { batchSize });
}

async function fillDatabase(writer: DefinitionWriter, limit: number | undefined, batchSize: number) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({
      db: drizzle({ client, schema }),
      clock: { now: () => new Date() },
      definitionWriter: writer,
    });
    const defined = readDecks()
      .flatMap((deck) => deck.content.words)
      .filter(hasDefinition) as (LibraryWordInput & Definition)[];
    const copied = await core.copyLibraryWordDefinitions(defined);
    console.log(`${copied.filled} Library Words given the Definition of their deck files.`);
    const written = await core.fillLibraryWordDefinitions({ batchSize, limit });
    return {
      filled: copied.filled + written.filled,
      problems: [...copied.problems, ...written.problems],
      costUsd: written.costUsd,
    };
  } finally {
    await client.end();
  }
}

/** Logs what each batch did, so a long run shows its progress. */
function loggingWriter(writer: DefinitionWriter): DefinitionWriter {
  let words = 0;
  let costUsd = 0;
  return {
    async writeDefinitions(requests) {
      const written = await writer.writeDefinitions(requests);
      words += requests.length;
      costUsd += written.costUsd;
      console.log(`  ${words} Words asked about, $${costUsd.toFixed(2)} so far`);
      return written;
    },
  };
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { limit: { type: "string" }, batch: { type: "string" } },
  });
  const [mode] = positionals;
  if (mode !== "files" && mode !== "db") {
    throw new Error("Say what to fill: pnpm definitions:fill files|db [--limit N] [--batch N]");
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set (.env.example)");
  const writer = loggingWriter(createGeminiDefinitionWriter(apiKey));
  const batchSize = Number(values.batch ?? DEFINITION_BATCH_SIZE);
  const limit = values.limit === undefined ? undefined : Number(values.limit);

  const run: DefinitionRun =
    mode === "files"
      ? await fillFiles(writer, limit ?? Infinity, batchSize)
      : await fillDatabase(writer, limit, batchSize);

  console.log(`Definitions: ${run.filled} written, cost $${run.costUsd.toFixed(2)}`);
  if (run.problems.length > 0) {
    console.log(`Not written, run again to retry (${run.problems.length}):`);
    for (const problem of run.problems) console.log(`  ${problem}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
