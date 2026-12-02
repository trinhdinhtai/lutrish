import { describe, expect, it } from "vitest";
import { answer, currentStep, lessonResults, meaningChoices, startLesson } from "./lesson";

/** Answers every step with `correct(step)` until the lesson ends; returns the steps. */
function play(
  lesson: ReturnType<typeof startLesson>,
  correct: (step: NonNullable<ReturnType<typeof currentStep>>) => boolean,
) {
  const steps = [];
  for (let step = currentStep(lesson); step; step = currentStep(lesson)) {
    steps.push(`${step.round}:${step.wordId}`);
    lesson = answer(lesson, correct(step));
  }
  return { steps, lesson };
}

describe("Nạp nhanh lesson", () => {
  it("asks each Word in Trắc nghiệm nghĩa, then in Lật thẻ", () => {
    const { steps, lesson } = play(startLesson(["a", "b"]), () => true);

    expect(steps).toEqual(["choice:a", "choice:b", "flip:a", "flip:b"]);
    expect(lessonResults(lesson)).toEqual([
      { wordId: "a", missed: false, remembered: true },
      { wordId: "b", missed: false, remembered: true },
    ]);
  });

  it("asks a Word missed in Trắc nghiệm again at the end of that round, until it is right", () => {
    let misses = 2;
    const { steps, lesson } = play(startLesson(["a", "b", "c"]), (step) =>
      step.round === "choice" && step.wordId === "a" && misses-- > 0 ? false : true,
    );

    expect(steps).toEqual([
      "choice:a", "choice:b", "choice:c", "choice:a", "choice:a",
      "flip:a", "flip:b", "flip:c",
    ]);
    expect(lessonResults(lesson)).toEqual([
      { wordId: "a", missed: true, remembered: true },
      { wordId: "b", missed: false, remembered: true },
      { wordId: "c", missed: false, remembered: true },
    ]);
  });

  it("takes Chưa nhớ on Lật thẻ as the final answer, without asking again", () => {
    const { steps, lesson } = play(startLesson(["a", "b"]), (step) =>
      !(step.round === "flip" && step.wordId === "b"),
    );

    expect(steps).toEqual(["choice:a", "choice:b", "flip:a", "flip:b"]);
    expect(lessonResults(lesson)).toContainEqual({ wordId: "b", missed: false, remembered: false });
  });

  it("tells how far the round has got, counting a Word asked again as still to do", () => {
    let lesson = startLesson(["a", "b"]);
    expect(currentStep(lesson)).toMatchObject({ roundIndex: 0, roundCount: 2, done: 0, total: 2 });

    lesson = answer(lesson, false);
    expect(currentStep(lesson)).toMatchObject({ wordId: "b", done: 0, total: 2 });
    lesson = answer(lesson, true);
    expect(currentStep(lesson)).toMatchObject({ wordId: "a", done: 1, total: 2 });
    lesson = answer(lesson, true);
    expect(currentStep(lesson)).toMatchObject({ round: "flip", roundIndex: 1, done: 0 });
  });

  it("has no results until it ends", () => {
    expect(() => lessonResults(startLesson(["a"]))).toThrow();
  });
});

describe("meaning choices", () => {
  const word = (id: string, meaning = `nghĩa ${id}`) => ({ id, meaning });

  it("gives the right meaning and three others, each meaning once", () => {
    const pool = [word("a"), word("b"), word("c"), word("d", "nghĩa a"), word("e"), word("f")];

    const choices = meaningChoices(pool[0], pool, () => 0);

    expect(choices).toHaveLength(4);
    expect(choices.map((c) => c.id)).toContain("a");
    expect(new Set(choices.map((c) => c.meaning)).size).toBe(4);
  });

  it("gives fewer choices when the pool has fewer meanings", () => {
    const pool = [word("a"), word("b")];

    expect(meaningChoices(pool[0], pool, Math.random).map((c) => c.id).sort()).toEqual(["a", "b"]);
  });
});
