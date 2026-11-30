import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Topic", () => {
  it("starts with the shared Topics, by name", async () => {
    const { core } = await createTestCore({ now });

    const names = (await core.listTopics()).map((topic) => topic.name);

    expect(names).toEqual([
      "Bán hàng & Khách hàng",
      "Email & Giao tiếp",
      "Họp hành",
      "IT & Phần mềm",
      "Văn phòng",
    ]);
  });
});
