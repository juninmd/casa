import { describe, expect, test } from "bun:test";

const read = (path: string) => Bun.file(new URL(path, import.meta.url)).text();

describe("Sonido → Casa bridge", () => {
  test("no button colour falls back to the design system's own palette", async () => {
    const tokens = await read("../node_modules/@juninmd/sonido/dist/tokens.css");
    const css = await read("./index.css");
    const names = new Set(tokens.match(/--sn-color-btn-(?:primary|secondary)-[a-z]+(?=:)/g));
    expect(names.size).toBeGreaterThan(4);
    expect([...names].filter((n) => !css.includes(`${n}:`))).toEqual([]);
  });
});
