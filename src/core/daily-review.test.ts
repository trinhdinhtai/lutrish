import { describe, expect, it } from "vitest";
import type { Rating } from ".";
import { createTestCore } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
const morning = new Date("2026-11-30T01:00:00Z"); // 08:00 in Hà Nội

function minutesLater(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function word(term: string) {
  return {
    key: term,
    term,
    partOfSpeech: "n",
    meaning: `nghĩa của ${term}`,
    ipa: `/${term}/`,
    example: `This is the ${term}.`,
    exampleTranslation: `Đây là ${term}.`,
  };
}

function deck(slug: string, terms: string[]) {
  return {
    source: `${slug}.json`,
    content: {
      slug,
      title: slug,
      description: `Bộ từ ${slug}.`,
      words: terms.map(word),
    },
  };
}

/** `count` terms named `${prefix}1`, `${prefix}2`, … */
function terms(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
}

async function setup(decks = [deck("hop-hanh", terms("meeting", 3))]) {
  const test = await createTestCore({ now: morning });
  await test.core.importCuratedDecks(decks);
  const learner = await test.core.ensureLearner(
    await test.signUp("lan@example.com"),
  );

  /** Word ids of the terms rated so far. */
  const wordIds = new Map<string, string>();

  /** Rates whatever Daily Review shows next and returns its term. */
  async function rateNext(rating: Rating) {
    const { next } = await test.core.dailyReview(learner.id);
    if (!next) throw new Error("Daily Review is done");
    await test.core.rate(learner.id, next.wordId, rating);
    wordIds.set(next.word.term, next.wordId);
    return next.word.term;
  }

  return { ...test, learner, rateNext, wordIds };
}

describe("Daily Review", () => {
  it("shows a Learner's first new Word with everything on both sides of the Card", async () => {
    const { core, learner } = await setup();
    await core.enroll(learner.id, "hop-hanh");

    const review = await core.dailyReview(learner.id);

    expect(review).toEqual({
      dueCount: 0,
      newCount: 3,
      next: {
        wordId: expect.any(String),
        isNew: true,
        word: {
          term: "meeting1",
          partOfSpeech: "n",
          meaning: "nghĩa của meeting1",
          ipa: "/meeting1/",
          example: "This is the meeting1.",
          exampleTranslation: "Đây là meeting1.",
        },
      },
    });
  });

  it("introduces new Words in Deck order as the Learner rates them", async () => {
    const { core, learner, rateNext } = await setup();
    await core.enroll(learner.id, "hop-hanh");

    expect(await rateNext("easy")).toBe("meeting1");
    expect(await rateNext("easy")).toBe("meeting2");
    expect(await rateNext("easy")).toBe("meeting3");
    expect(await core.dailyReview(learner.id)).toEqual({
      dueCount: 0,
      newCount: 0,
      next: null,
    });
  });

  it("logs every rating with the FSRS state before and after", async () => {
    const { core, clock, learner, rateNext } = await setup();
    await core.enroll(learner.id, "hop-hanh");
    const { next } = await core.dailyReview(learner.id);

    await rateNext("again");
    clock.set(minutesLater(morning, 1));
    await rateNext("good");

    const history = await core.reviewHistory(learner.id, next!.wordId);
    expect(history).toMatchObject([
      {
        rating: "again",
        reviewedAt: morning,
        before: { scheduleStatus: "new", reps: 0 },
        after: {
          scheduleStatus: "learning",
          reps: 1,
          dueAt: minutesLater(morning, 1),
        },
      },
      {
        rating: "good",
        reviewedAt: minutesLater(morning, 1),
        before: { scheduleStatus: "learning", reps: 1 },
        after: { scheduleStatus: "learning", reps: 2 },
      },
    ]);
  });

  it("brings a new Word rated Quên back in the same session once its step is up", async () => {
    const { core, clock, learner, rateNext } = await setup();
    await core.enroll(learner.id, "hop-hanh");

    expect(await rateNext("again")).toBe("meeting1");
    // Its one-minute step is not up: the other new Words come first.
    expect(await rateNext("easy")).toBe("meeting2");

    clock.set(minutesLater(morning, 2));
    expect(await rateNext("good")).toBe("meeting1");
    expect(await rateNext("easy")).toBe("meeting3");
  });

  it("shows a Card still in its learning steps ahead of time rather than ending the session", async () => {
    const { core, learner, rateNext } = await setup([
      deck("hop-hanh", ["agenda"]),
    ]);
    await core.enroll(learner.id, "hop-hanh");

    await rateNext("again");

    const review = await core.dailyReview(learner.id);
    expect(review).toMatchObject({
      dueCount: 1,
      newCount: 0,
      next: { isNew: false, word: { term: "agenda" } },
    });
  });

  it("finishes the day once every Card has left its learning steps", async () => {
    const { core, clock, learner, rateNext } = await setup([
      deck("hop-hanh", ["agenda"]),
    ]);
    await core.enroll(learner.id, "hop-hanh");

    await rateNext("again");
    let minutes = 0;
    while ((await core.dailyReview(learner.id)).next) {
      minutes += 15;
      clock.set(minutesLater(morning, minutes));
      await rateNext("good");
    }

    expect(minutes).toBeGreaterThan(0);
    expect(await core.dailyReview(learner.id)).toEqual({
      dueCount: 0,
      newCount: 0,
      next: null,
    });
  });

  it("schedules a Card by FSRS: Dễ on a new Word waits days, not until later today", async () => {
    const { core, clock, learner, rateNext } = await setup([
      deck("hop-hanh", ["agenda"]),
    ]);
    await core.enroll(learner.id, "hop-hanh");
    const { next } = await core.dailyReview(learner.id);

    await rateNext("easy");

    const [{ after }] = await core.reviewHistory(learner.id, next!.wordId);
    expect(after.scheduleStatus).toBe("review");
    expect(after.scheduledDays).toBeGreaterThanOrEqual(2);

    clock.set(new Date("2026-11-30T16:59:00Z")); // 23:59, still today
    expect((await core.dailyReview(learner.id)).next).toBeNull();

    clock.set(after.dueAt);
    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      next: { isNew: false, word: { term: "agenda" } },
    });
  });

  it("puts every Card due today before new Words, with no limit on due Cards", async () => {
    const words = terms("w", 12);
    const { core, clock, learner, rateNext, wordIds } = await setup([
      deck("hop-hanh", words),
    ]);
    await core.enroll(learner.id, "hop-hanh");
    for (let i = 0; i < 10; i++) await rateNext("easy");

    // The ten Cards are all due by the end of the day FSRS gave them.
    const [{ after }] = await core.reviewHistory(
      learner.id,
      wordIds.get("w1")!,
    );
    clock.set(after.dueAt);
    const review = await core.dailyReview(learner.id);

    expect(review).toMatchObject({
      dueCount: 10,
      newCount: 2,
      next: { isNew: false, word: { term: "w1" } },
    });
    for (let i = 0; i < 10; i++) {
      expect((await core.dailyReview(learner.id)).next?.isNew).toBe(false);
      await rateNext("good");
    }
    expect(await rateNext("easy")).toBe("w11");
  });

  it("brings a reviewed Card rated Quên back through relearning in the same session", async () => {
    const { core, clock, learner, rateNext, wordIds } = await setup([
      deck("hop-hanh", ["agenda", "minutes"]),
    ]);
    await core.enroll(learner.id, "hop-hanh");
    await rateNext("easy");
    const agenda = wordIds.get("agenda")!;
    const [{ after }] = await core.reviewHistory(learner.id, agenda);

    clock.set(after.dueAt);
    expect(await rateNext("again")).toBe("agenda");
    const [, relearn] = await core.reviewHistory(learner.id, agenda);
    expect(relearn.after).toMatchObject({ state: 3, lapses: 1 });

    expect(await rateNext("easy")).toBe("minutes");
    expect(await rateNext("good")).toBe("agenda");
  });
});
