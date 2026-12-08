import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createTestCore, deckFile } from "./testing";

describe("Profile", () => {
  it("shows another Learner's name and the day they joined", async () => {
    const { core, clock, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const lan = await core.ensureLearner(await signUp("lan@example.com", "Nguyễn Lan"));
    clock.set(new Date("2026-12-03T02:00:00Z"));
    const minh = await core.ensureLearner(await signUp("minh@example.com", "Trần Minh"));

    expect(await core.profile(minh.id, lan.id)).toEqual({
      learnerId: lan.id,
      name: "Nguyễn Lan",
      image: null,
      joinedAt: new Date("2026-11-27T08:00:00Z"),
      streak: 0,
      learnedWordCount: 0,
      isSelf: false,
      relationship: "none",
    });
  });

  it("shows how the Learner looking relates to the one shown", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const lan = await core.ensureLearner(await signUp("lan@example.com", "Lan"));
    const minh = await core.ensureLearner(await signUp("minh@example.com", "Minh"));

    await core.sendFriendRequest(lan.id, minh.id);
    expect(await core.profile(lan.id, minh.id)).toMatchObject({ relationship: "sent" });
    expect(await core.profile(minh.id, lan.id)).toMatchObject({ relationship: "received" });

    await core.acceptFriendRequest(minh.id, lan.id);
    expect(await core.profile(lan.id, minh.id)).toMatchObject({ relationship: "friends" });
  });

  it("knows when the Learner looking is the one shown", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const lan = await core.ensureLearner(await signUp("lan@example.com", "Nguyễn Lan"));

    expect(await core.profile(lan.id, lan.id)).toMatchObject({
      isSelf: true,
      relationship: null,
    });
  });

  it("is null for a Learner who does not exist", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const lan = await core.ensureLearner(await signUp("lan@example.com"));

    expect(await core.profile(lan.id, randomUUID())).toBeNull();
    expect(await core.profile(lan.id, "khong-phai-id")).toBeNull();
  });

  it("calls a Learner with a blank name Người học Lutrish, and never shows an email", async () => {
    const { core, signUp } = await createTestCore({
      now: new Date("2026-11-27T08:00:00Z"),
    });
    const blank = await core.ensureLearner(await signUp("an@example.com", "   "));
    const lan = await core.ensureLearner(await signUp("lan@example.com", "  Nguyễn Lan  "));

    const profile = await core.profile(lan.id, blank.id);
    expect(profile).toMatchObject({ name: "Người học Lutrish" });
    expect(JSON.stringify(profile)).not.toContain("an@example.com");
    expect(await core.profile(blank.id, lan.id)).toMatchObject({ name: "Nguyễn Lan" });
  });

  it("shows the Learner's Streak and how many Words they have learned", async () => {
    const test = await createTestCore({ now: new Date("2026-09-01T01:00:00Z") });
    const terms = Array.from({ length: 12 }, (_, i) => `w${i + 1}`);
    await test.importDecks(deckFile("w", terms));
    const lan = await test.core.ensureLearner(await test.signUp("lan@example.com", "Lan"));
    const minh = await test.core.ensureLearner(await test.signUp("minh@example.com", "Minh"));
    const { words } = (await test.core.learnSession(lan.id, "w"))!;
    for (const word of words.slice(0, 10)) {
      await test.core.markWordKnown(lan.id, word.id);
    }

    // Long after, all 10 Cards are due; rating them makes today a Studied Day.
    test.clock.set(new Date("2026-11-30T01:00:00Z"));
    for (let i = 0; i < 10; i++) {
      const { next } = await test.core.dailyReview(lan.id);
      await test.core.rate(lan.id, next!.wordId, "good");
    }

    expect(await test.core.profile(minh.id, lan.id)).toMatchObject({
      streak: 1,
      learnedWordCount: 10,
    });
  });
});
