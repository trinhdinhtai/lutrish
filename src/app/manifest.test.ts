import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("the web app manifest", () => {
  it("installs Lutrish as a standalone app in the brand colour", () => {
    const m = manifest();
    expect(m.name).toBe("Lutrish");
    expect(m.short_name).toBe("Lutrish");
    expect(m.lang).toBe("vi");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#0d7480");
  });

  it("offers the icon sizes Android needs, including a maskable one", () => {
    const icons = manifest().icons ?? [];
    expect(icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("points only at icons that are in public/", () => {
    for (const icon of manifest().icons ?? []) {
      expect(existsSync(join("public", icon.src)), icon.src).toBe(true);
    }
  });
});
