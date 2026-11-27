import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

describe("Learner", () => {
  it("is created for a newly signed-in user with default settings", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const userId = await signUp("lan@example.com");

    const learner = await core.ensureLearner(userId);

    expect(learner).toMatchObject({
      userId,
      timezone: "Asia/Ho_Chi_Minh",
      newWordLimit: 10,
      createdAt: new Date("2026-11-27T08:00:00Z"),
    });
  });

  it("stays the same Learner when the user signs in again later", async () => {
    const { core, clock, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const userId = await signUp("lan@example.com");
    const first = await core.ensureLearner(userId);

    clock.set(new Date("2026-12-03T02:00:00Z"));
    const again = await core.ensureLearner(userId);

    expect(again).toEqual(first);
  });

  it("is separate for each user", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const lan = await core.ensureLearner(await signUp("lan@example.com"));
    const minh = await core.ensureLearner(await signUp("minh@example.com"));

    expect(minh.id).not.toBe(lan.id);
  });
});
