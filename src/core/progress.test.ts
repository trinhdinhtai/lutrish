import { describe, expect, it } from "vitest";
import type { Rating } from ".";
import { createTestCore } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
const morning = new Date("2026-11-30T01:00:00Z"); // 08:00 on 30/11 in Hà Nội

function minutesLater(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function daysLater(date: Date, days: number) {
  return minutesLater(date, days * 24 * 60);
}

function deck(slug: string, count: number) {
  return {
    source: `${slug}.json`,
    content: {
      slug,
      title: slug,
      description: `Bộ từ ${slug}.`,
      words: Array.from({ length: count }, (_, i) => {
        const term = `${slug}${i + 1}`;
        return {
          key: term,
          term,
          partOfSpeech: "n",
          meaning: `nghĩa của ${term}`,
          ipa: `/${term}/`,
          example: `This is the ${term}.`,
          exampleTranslation: `Đây là ${term}.`,
        };
      }),
    },
  };
}

async function setup({ words = 30 }: { words?: number } = {}) {
  const test = await createTestCore({ now: morning });
  await test.core.importCuratedDecks([deck("w", words)]);
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  await test.core.enroll(learner.id, "w");

  /** Rates whatever Daily Review shows next `times` times. */
  async function rate(times: number, rating: Rating = "good") {
    for (let i = 0; i < times; i++) {
      const { next } = await test.core.dailyReview(learner.id);
      if (!next) throw new Error("Daily Review is done");
      await test.core.rate(learner.id, next.wordId, rating);
    }
  }

  return { ...test, learner, rate };
}

describe("Studied Day and Streak", () => {
  it("makes today a Studied Day once the Learner rates 10 Cards", async () => {
    const { core, learner, rate } = await setup();

    // Quên keeps each Card due today, in its learning steps.
    await rate(9, "again");
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });

    await rate(1, "again");
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 1,
      studiedToday: true,
    });
  });

  it("makes today a Studied Day once no Card is left due, after even one rating", async () => {
    const { core, learner, rate } = await setup();

    // Dễ puts a new Word's Card days away, leaving nothing due today.
    await rate(1, "easy");

    expect(await core.progress(learner.id)).toMatchObject({
      streak: 1,
      studiedToday: true,
    });
  });

  it("does not count a day without ratings, even with no Card due", async () => {
    const { core, clock, learner, rate } = await setup();
    await rate(1, "easy");

    clock.set(daysLater(morning, 1));
    expect((await core.dailyReview(learner.id)).dueCount).toBe(0);
    expect(await core.progress(learner.id)).toMatchObject({ studiedToday: false });

    clock.set(daysLater(morning, 2));
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });
  });

  it("counts Studied Days in a row, keeping yesterday's Streak until today is studied", async () => {
    const { core, clock, learner, rate } = await setup();
    for (const day of [0, 1, 2]) {
      clock.set(daysLater(morning, day));
      await rate(1, "easy");
    }
    expect(await core.progress(learner.id)).toMatchObject({ streak: 3, studiedToday: true });

    // Next morning: not studied yet, but the Streak is not lost.
    clock.set(daysLater(morning, 3));
    expect(await core.progress(learner.id)).toMatchObject({ streak: 3, studiedToday: false });

    await rate(1, "easy");
    expect(await core.progress(learner.id)).toMatchObject({ streak: 4, studiedToday: true });
  });

  it("starts the Streak over after a day missed", async () => {
    const { core, clock, learner, rate } = await setup();
    await rate(1, "easy");

    clock.set(daysLater(morning, 2));
    expect(await core.progress(learner.id)).toMatchObject({ streak: 0 });

    await rate(1, "easy");
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1 });
  });

  it("keeps a Studied Day once earned, even when later Ratings leave Cards due", async () => {
    const { core, learner, rate } = await setup();
    await rate(1, "easy");

    await rate(1, "again");
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1, studiedToday: true });

    // Undoing a Rating that did not make the Studied Day keeps it too.
    await core.undoLastRating(learner.id);
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1, studiedToday: true });
  });

  it("takes the Studied Day back when the Rating that made it is undone", async () => {
    const { core, learner, rate } = await setup();
    await rate(10, "again");

    await core.undoLastRating(learner.id);

    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });
  });

  describe("days in the Learner's timezone", () => {
    it("counts 23:30 in Hà Nội for that day and 00:30 for the next", async () => {
      const { core, clock, learner, rate } = await setup();

      clock.set(new Date("2026-11-30T16:30:00Z")); // 23:30 on 30/11 in Hà Nội
      await rate(1, "easy");
      clock.set(new Date("2026-11-30T17:30:00Z")); // 00:30 on 1/12 in Hà Nội
      expect(await core.progress(learner.id)).toMatchObject({
        streak: 1,
        studiedToday: false,
      });

      await rate(1, "easy");
      expect(await core.progress(learner.id)).toMatchObject({
        streak: 2,
        studiedToday: true,
      });
    });

    it("follows a Learner in another timezone", async () => {
      const { core, clock, learner, rate, setTimezone } = await setup();
      await setTimezone(learner.id, "America/New_York"); // UTC-5

      clock.set(new Date("2026-12-01T03:00:00Z")); // 22:00 on 30/11 in New York
      await rate(1, "easy");
      clock.set(new Date("2026-12-01T06:00:00Z")); // 01:00 on 1/12 in New York
      await rate(1, "easy");

      expect(await core.progress(learner.id)).toMatchObject({
        streak: 2,
        studiedToday: true,
      });
    });
  });
});

describe("Progress", () => {
  it("counts the Cards due today and the Words the Learner has learned", async () => {
    const { core, learner, rate } = await setup();
    expect(await core.progress(learner.id)).toMatchObject({
      dueToday: 0,
      learnedWordCount: 0,
    });

    await rate(2, "again");
    await rate(1, "easy");

    expect(await core.progress(learner.id)).toMatchObject({
      dueToday: 2,
      learnedWordCount: 3,
    });
  });

  it("forecasts the Cards due on each of the next 7 days", async () => {
    const { core, clock, learner, rate } = await setup();
    // On a new Word, Được waits about 4.8 days and Dễ about 54.
    await rate(2, "good");
    await rate(1, "easy");
    // Quên keeps a Card due today, not in the forecast.
    await rate(1, "again");

    expect((await core.progress(learner.id)).forecast).toEqual([
      { day: "2026-12-01", dueCount: 0 },
      { day: "2026-12-02", dueCount: 0 },
      { day: "2026-12-03", dueCount: 0 },
      { day: "2026-12-04", dueCount: 0 },
      { day: "2026-12-05", dueCount: 2 },
      { day: "2026-12-06", dueCount: 0 },
      { day: "2026-12-07", dueCount: 0 },
    ]);

    clock.set(daysLater(morning, 3));
    expect((await core.progress(learner.id)).forecast.slice(0, 3)).toEqual([
      { day: "2026-12-04", dueCount: 0 },
      { day: "2026-12-05", dueCount: 2 },
      { day: "2026-12-06", dueCount: 0 },
    ]);
  });

  it("leaves a paused Deck's Cards out of what is due", async () => {
    const { core, learner, rate } = await setup();
    await rate(1, "good");
    await rate(1, "again");

    await core.pauseEnrollment(learner.id, "w");

    const progress = await core.progress(learner.id);
    expect(progress.dueToday).toBe(0);
    expect(progress.forecast.every((d) => d.dueCount === 0)).toBe(true);
    expect(progress.learnedWordCount).toBe(2);
  });
});

