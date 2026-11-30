import "server-only";
import { createCore } from "@/core";
import { db } from "./db";
import { createGeminiPassageWriter } from "./gemini-passage-writer";

const geminiApiKey = process.env.GEMINI_API_KEY;

export const core = createCore({
  db,
  clock: { now: () => new Date() },
  // Without a key the AI features say they are not set up; nothing else
  // changes.
  passageWriter: geminiApiKey
    ? createGeminiPassageWriter(geminiApiKey)
    : undefined,
});
