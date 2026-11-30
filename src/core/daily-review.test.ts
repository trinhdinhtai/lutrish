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
        intervals: expect.any(Object),
        word: {
          term: "meeting1",
          partOfSpeech: "n",
          meaning: "nghĩa của meeting1",
          ipa: "/meeting1/",
          example: "This is the meeting1.",
          exampleTranslation: "Đây là meeting1.",
        },
      },
      canUndo: false,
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
      canUndo: true,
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
      canUndo: true,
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

  describe("new Words", () => {
    /** Rates `count` items Dễ and returns their terms. */
    async function rateMany(rateNext: (r: Rating) => Promise<string>, count: number) {
      const rated = [];
      for (let i = 0; i < count; i++) rated.push(await rateNext("easy"));
      return rated;
    }

    it("alternate between Decks, each in its own order", async () => {
      const { core, learner, rateNext } = await setup([
        deck("hop-hanh", terms("a", 3)),
        deck("email", terms("b", 2)),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await core.enroll(learner.id, "email");

      expect(await rateMany(rateNext, 5)).toEqual(["a1", "b1", "a2", "b2", "a3"]);
    });

    it("stop at the New Word Limit counted over every enrolled Deck", async () => {
      const { core, learner, rateNext } = await setup([
        deck("hop-hanh", terms("a", 8)),
        deck("email", terms("b", 8)),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await core.enroll(learner.id, "email");
      expect((await core.dailyReview(learner.id)).newCount).toBe(10);

      await rateMany(rateNext, 10);

      expect(await core.dailyReview(learner.id)).toEqual({
        dueCount: 0,
        newCount: 0,
        next: null,
        canUndo: true,
      });
    });

    it("start again on the Learner's next day, picking up the round-robin where it stopped", async () => {
      const { core, clock, learner, rateNext } = await setup([
        deck("hop-hanh", terms("a", 9)),
        deck("email", terms("b", 9)),
        deck("du-an", terms("c", 9)),
      ]);
      for (const slug of ["hop-hanh", "email", "du-an"]) {
        await core.enroll(learner.id, slug);
      }
      expect(await rateMany(rateNext, 10)).toEqual([
        "a1", "b1", "c1", "a2", "b2", "c2", "a3", "b3", "c3", "a4",
      ]);

      // 23:59 in Hà Nội: still the same day.
      clock.set(new Date("2026-11-30T16:59:00Z"));
      expect((await core.dailyReview(learner.id)).newCount).toBe(0);

      // Midnight in Hà Nội starts the next day.
      clock.set(new Date("2026-11-30T17:00:00Z"));
      const review = await core.dailyReview(learner.id);
      expect(review.newCount).toBe(10);
      expect(review.next?.word.term).toBe("b4");
    });

    it("give a Deck enrolled later its turn without waiting for the others", async () => {
      const { core, clock, learner, rateNext } = await setup([
        deck("hop-hanh", terms("a", 20)),
        deck("email", terms("b", 20)),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateMany(rateNext, 10);

      clock.set(new Date("2026-12-01T01:00:00Z"));
      await core.enroll(learner.id, "email");

      expect(await rateMany(rateNext, 4)).toEqual(["b1", "a11", "b2", "a12"]);
    });

    it("cannot be rated beyond today's New Word Limit", async () => {
      const { core, learner, rateNext } = await setup([
        deck("hop-hanh", terms("a", 11)),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateMany(rateNext, 10);
      const eleventh = (await core.getCuratedDeck("hop-hanh"))!.words[10];

      await expect(core.rate(learner.id, eleventh.id, "easy")).rejects.toThrow();
    });

    it("leave out retired Words", async () => {
      const { core, learner, rateNext } = await setup([
        deck("hop-hanh", ["agenda", "minutes", "deadline"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await core.importCuratedDecks([deck("hop-hanh", ["agenda", "deadline"])]);

      expect(await rateMany(rateNext, 2)).toEqual(["agenda", "deadline"]);
      expect((await core.dailyReview(learner.id)).next).toBeNull();
    });
  });

  it("leaves out the Card of a Word retired after it was learned", async () => {
    const { core, clock, learner, rateNext, wordIds } = await setup([
      deck("hop-hanh", ["agenda", "minutes"]),
    ]);
    await core.enroll(learner.id, "hop-hanh");
    await rateNext("easy");
    await rateNext("easy");
    const [{ after }] = await core.reviewHistory(learner.id, wordIds.get("agenda")!);

    await core.importCuratedDecks([deck("hop-hanh", ["minutes"])]);
    clock.set(after.dueAt);

    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      next: { word: { term: "minutes" } },
    });
  });

  it("picks up where the Learner left off when they come back the same day", async () => {
    const { core, clock, learner, rateNext } = await setup();
    await core.enroll(learner.id, "hop-hanh");
    await rateNext("easy");
    await rateNext("again");

    clock.set(minutesLater(morning, 240));

    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      newCount: 1,
      next: { isNew: false, word: { term: "meeting2" } },
    });
  });

  describe("paused Enrollment", () => {
    it("keeps the Deck's due Cards and new Words out of Daily Review", async () => {
      const { core, clock, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
        deck("email", ["inbox", "reply"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await core.enroll(learner.id, "email");
      expect([await rateNext("good"), await rateNext("good")]).toEqual(["agenda", "inbox"]);
      const [{ after }] = await core.reviewHistory(learner.id, wordIds.get("agenda")!);

      await core.pauseEnrollment(learner.id, "hop-hanh");
      clock.set(after.dueAt);

      const review = await core.dailyReview(learner.id);
      expect(review).toMatchObject({ dueCount: 1, newCount: 1 });
      expect(review.next?.word.term).toBe("inbox");
      await expect(
        core.rate(learner.id, wordIds.get("agenda")!, "good"),
      ).rejects.toThrow("is not due today");
      const minutes = (await core.getCuratedDeck("hop-hanh"))!.words[1];
      await expect(core.rate(learner.id, minutes.id, "good")).rejects.toThrow(
        "is not a new Word for today",
      );
    });

    it("brings the Deck's Cards back with their FSRS state and history once resumed", async () => {
      const { core, clock, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("good");
      const agenda = wordIds.get("agenda")!;
      const history = await core.reviewHistory(learner.id, agenda);

      await core.pauseEnrollment(learner.id, "hop-hanh");
      clock.set(new Date("2026-12-05T01:00:00Z"));
      expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 0, newCount: 0 });

      await core.resumeEnrollment(learner.id, "hop-hanh");

      expect(await core.dailyReview(learner.id)).toMatchObject({
        dueCount: 1,
        newCount: 1,
        next: { isNew: false, word: { term: "agenda" } },
      });
      expect(await core.reviewHistory(learner.id, agenda)).toEqual(history);
      await core.rate(learner.id, agenda, "good");
      const [, second] = await core.reviewHistory(learner.id, agenda);
      expect(second.before).toEqual(history[0].after);
    });

    it("can only be set on a Deck the Learner is enrolled in", async () => {
      const { core, learner } = await setup();

      await expect(core.pauseEnrollment(learner.id, "hop-hanh")).rejects.toThrow(
        'Not enrolled in Deck "hop-hanh"',
      );
    });
  });

  describe("interval preview", () => {
    it("tells how long each Rating of a new Word puts off its next review", async () => {
      const { core, learner } = await setup();
      await core.enroll(learner.id, "hop-hanh");

      const { next } = await core.dailyReview(learner.id);

      const { again, hard, good, easy } = next!.intervals;
      expect(again).toBe(60_000);
      expect(hard).toBeGreaterThan(again);
      expect(good).toBeGreaterThan(hard);
      expect(easy).toBeGreaterThanOrEqual(2 * 24 * 60 * 60_000);
    });

    it("matches when the Card actually comes back after the Rating", async () => {
      const { core, clock, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("easy");
      const [{ after }] = await core.reviewHistory(learner.id, wordIds.get("agenda")!);
      const reviewAt = minutesLater(after.dueAt, 30);
      clock.set(reviewAt);

      const { next } = await core.dailyReview(learner.id);
      await rateNext("good");

      const [, second] = await core.reviewHistory(learner.id, wordIds.get("agenda")!);
      expect(next!.intervals.good).toBe(
        second.after.dueAt.getTime() - reviewAt.getTime(),
      );
    });
  });

  describe("undo", () => {
    it("turns a just-rated new Word back into a new Word with no history", async () => {
      const { core, learner, rateNext, wordIds } = await setup();
      await core.enroll(learner.id, "hop-hanh");
      const before = await core.dailyReview(learner.id);
      await rateNext("easy");

      expect(await core.undoLastRating(learner.id)).toBe(true);

      expect(await core.dailyReview(learner.id)).toEqual(before);
      expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toEqual([]);
    });

    it("gives a reviewed Card back its FSRS state from before the Rating and puts it back in the queue", async () => {
      const { core, clock, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("easy");
      await rateNext("easy");
      const agenda = wordIds.get("agenda")!;
      const [first] = await core.reviewHistory(learner.id, agenda);
      clock.set(first.after.dueAt);
      const before = await core.dailyReview(learner.id);
      await rateNext("again");

      expect(await core.undoLastRating(learner.id)).toBe(true);

      // Same intervals means the same FSRS state.
      expect(await core.dailyReview(learner.id)).toEqual({ ...before, canUndo: false });
      expect(await core.reviewHistory(learner.id, agenda)).toEqual([first]);
    });

    it("takes back only the latest Rating, however often the Learner asks", async () => {
      const { core, learner, rateNext, wordIds } = await setup();
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("easy");
      const afterFirst = await core.dailyReview(learner.id);
      await rateNext("easy");

      expect(await core.undoLastRating(learner.id)).toBe(true);
      expect(await core.undoLastRating(learner.id)).toBe(false);

      expect(await core.dailyReview(learner.id)).toEqual({ ...afterFirst, canUndo: false });
      expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toHaveLength(1);
    });

    it("has nothing to take back before the first Rating", async () => {
      const { core, learner } = await setup();
      await core.enroll(learner.id, "hop-hanh");

      expect(await core.undoLastRating(learner.id)).toBe(false);
    });

    it("is offered once the Learner has rated, until they undo", async () => {
      const { core, learner, rateNext } = await setup();
      await core.enroll(learner.id, "hop-hanh");
      expect((await core.dailyReview(learner.id)).canUndo).toBe(false);

      await rateNext("good");
      expect((await core.dailyReview(learner.id)).canUndo).toBe(true);

      await core.undoLastRating(learner.id);
      expect((await core.dailyReview(learner.id)).canUndo).toBe(false);
    });

    it("cannot take back a Rating from an earlier day", async () => {
      const { core, clock, learner, rateNext, wordIds } = await setup();
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("easy");

      clock.set(new Date("2026-11-30T17:00:00Z")); // midnight, the next day
      expect((await core.dailyReview(learner.id)).canUndo).toBe(false);
      expect(await core.undoLastRating(learner.id)).toBe(false);
      expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toHaveLength(1);
    });
  });

  describe("rating", () => {
    it("rejects a Card that is not due today", async () => {
      const { core, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("easy");

      await expect(
        core.rate(learner.id, wordIds.get("agenda")!, "good"),
      ).rejects.toThrow();
      expect(await core.reviewHistory(learner.id, wordIds.get("agenda")!)).toHaveLength(1);
    });

    it("rejects the Card of a retired Word", async () => {
      const { core, learner, rateNext, wordIds } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await rateNext("again");
      await core.importCuratedDecks([deck("hop-hanh", ["minutes"])]);

      await expect(
        core.rate(learner.id, wordIds.get("agenda")!, "good"),
      ).rejects.toThrow();
    });
  });
});
