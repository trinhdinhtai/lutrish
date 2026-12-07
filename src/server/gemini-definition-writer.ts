/**
 * A DefinitionWriter backed by Gemini. Used by scripts, so it does not
 * import "server-only"; only server code may import it.
 */
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  DEFINITION_MAX_LENGTH,
  type DefinitionAnswer,
  type DefinitionWriter,
} from "@/core";
import { GEMINI_MODEL, geminiCost } from "./gemini";

/** One call should never take longer than this. */
const TIMEOUT_MS = 120_000;

const SYSTEM = `You write learner's-dictionary definitions for Vietnamese people learning English (CEFR A1 to C1, TOEIC and IELTS).
For each word you get its part of speech, its Vietnamese meaning and an example sentence. Together they say which sense of the word is meant: define that sense only, even when the word has a more common one (if "bank" (n) means "bờ sông", define the side of a river, not the place for money).
The English definition is one sentence in the style of a learner's dictionary: simple, common words, easier than the word itself, without repeating the word or its family. Fit the part of speech: a noun is defined as a noun phrase ("a person who..."), a verb starts with "to" or a verb phrase, an adjective as "having..." or "describes...". No full stop at the end.
The Vietnamese is a close, natural translation of that English definition, not the short Vietnamese meaning again.
Keep each under 150 characters; never more than ${DEFINITION_MAX_LENGTH}.`;

const SCHEMA = {
  type: "object",
  properties: {
    definitions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string" },
          definition: { type: "string" },
          definitionTranslation: { type: "string" },
        },
        required: ["key", "definition", "definitionTranslation"],
      },
    },
  },
  required: ["definitions"],
};

function isAnswer(value: unknown): value is DefinitionAnswer {
  const a = value as DefinitionAnswer | null;
  return (
    typeof a?.key === "string" &&
    typeof a.definition === "string" &&
    typeof a.definitionTranslation === "string"
  );
}

export function createGeminiDefinitionWriter(apiKey: string): DefinitionWriter {
  const ai = new GoogleGenAI({ apiKey });
  return {
    /**
     * Asks for every Definition of `requests` in one call. An answer that
     * is not the asked shape still cost money, so it comes back as no
     * answers with its cost; the caller reports each Word as unanswered.
     */
    async writeDefinitions(requests) {
      const words = requests.map(({ key, term, partOfSpeech, meaning, example }) => ({
        key,
        word: term,
        partOfSpeech,
        vietnameseMeaning: meaning,
        example,
      }));
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Write the English definition and its Vietnamese translation for each of these ${words.length} words. Answer for every key, once.\n${JSON.stringify(words, null, 1)}`,
        config: {
          systemInstruction: SYSTEM,
          responseMimeType: "application/json",
          responseJsonSchema: SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          httpOptions: { timeout: TIMEOUT_MS },
        },
      });
      let definitions: unknown = null;
      try {
        definitions = (JSON.parse(response.text ?? "") as { definitions?: unknown })
          .definitions;
      } catch {
        // Read as no answers below.
      }
      return {
        result: Array.isArray(definitions) ? definitions.filter(isAnswer) : [],
        costUsd: geminiCost(response.usageMetadata ?? {}),
      };
    },
  };
}
