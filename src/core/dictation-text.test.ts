import { describe, expect, it } from "vitest";
import { isDictationRight } from "./dictation-text";

describe("Grading a typed Dictation Line", () => {
  it.each([
    ["the line as written", "Good morning, Anna.", "Good morning, Anna."],
    ["another letter case", "Good morning, Anna.", "GOOD morning, anna."],
    ["no punctuation", "Wait... is that you?", "wait is that you"],
    ["extra punctuation", "Yes I do.", "Yes, I do!"],
    ["a straight apostrophe for a curly one", "It’s late.", "it's late"],
    ["a curly apostrophe for a straight one", "It's late.", "it’s late"],
    ["a modifier letter for an apostrophe", "It's late.", "it\u02BCs late"],
    ["an acute accent for an apostrophe", "It's late.", "it\u00B4s late"],
    ["a prime for an apostrophe", "It's late.", "it\u2032s late"],
    ["no apostrophe", "It's late.", "its late"],
    ["extra spaces and line breaks", "See you soon.", "  see   you\n soon "],
    ["a space for a hyphen", "A well-known song.", "a well known song"],
    ["a hyphen for a space", "A well known song.", "a well-known song"],
  ])("accepts %s", (_, english, typed) => {
    expect(isDictationRight({ english, acceptedSpellings: [] }, typed)).toBe(true);
  });

  it.each([
    ["a wrong word", "good evening anna"],
    ["a missing word", "good morning"],
    ["an extra word", "good morning dear anna"],
    ["joined words", "goodmorning anna"],
    ["a split word", "good mor ning anna"],
    ["nothing", ""],
    ["only punctuation", " ... "],
  ])("refuses %s", (_, typed) => {
    expect(isDictationRight({ english: "Good morning, Anna.", acceptedSpellings: [] }, typed)).toBe(false);
  });

  it.each([
    ["at the start", "Colour matters here.", "color matters here"],
    ["in the middle", "The colour matters.", "The color matters."],
    ["at the end", "I like this colour.", "i like this color"],
    ["and the line's own spelling", "I like this colour.", "i like this colour"],
    ["at each place, mixed", "Colour by colour by colour.", "color by colour by color"],
  ])("accepts an Accepted Spelling %s", (_, english, typed) => {
    const line = { english, acceptedSpellings: [{ phrase: "colour", spelling: "color" }] };
    expect(isDictationRight(line, typed)).toBe(true);
  });

  it("accepts an Accepted Spelling with more or fewer words than its phrase", () => {
    const line = {
      english: "Meet me at ten thirty in the car park.",
      acceptedSpellings: [
        { phrase: "ten thirty", spelling: "1030" },
        { phrase: "ten thirty", spelling: "10:30" },
        { phrase: "car park", spelling: "carpark" },
      ],
    };

    expect(isDictationRight(line, "meet me at 1030 in the carpark")).toBe(true);
    expect(isDictationRight(line, "meet me at 10:30 in the car park")).toBe(true);
    expect(isDictationRight(line, "meet me at 10 in the car park")).toBe(false);
  });

  it("accepts an Accepted Spelling only where its whole phrase stands", () => {
    const line = {
      english: "Ten people came at ten thirty.",
      acceptedSpellings: [{ phrase: "ten thirty", spelling: "10 30" }],
    };

    expect(isDictationRight(line, "ten people came at 10 30")).toBe(true);
    expect(isDictationRight(line, "10 30 people came at ten thirty")).toBe(false);
  });

  it("does not let a word be left out for an Accepted Spelling without words", () => {
    const line = {
      english: "Ten percent off.",
      acceptedSpellings: [{ phrase: "percent", spelling: "%" }],
    };

    expect(isDictationRight(line, "ten off")).toBe(false);
  });

  it("does not accept “it is” for “it's”", () => {
    expect(isDictationRight({ english: "It's late.", acceptedSpellings: [] }, "it is late")).toBe(false);
  });
});
