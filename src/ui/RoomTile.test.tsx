import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { isTurnedOn } from "../core/types";
import { DEMO_ENTITIES } from "../data/demo";
import { RoomTile } from "./RoomTile";

const tile = (room: string) => {
  const list = DEMO_ENTITIES.filter((e) => e.room === room);
  return renderToStaticMarkup(
    <RoomTile
      name={room}
      active={false}
      on={list.filter(isTurnedOn).length}
      total={list.length}
      onSelect={() => {}}
      index={0}
    />,
  );
};

describe("room tile count", () => {
  test("counts every device whose card says Ligado, not only the lights", () => {
    expect(tile("Sala")).toContain("2 de 4 ligados"); // light and Echo; the lock is only locked
    expect(tile("Varanda")).toContain("1 de 2 ligados"); // the camera
    expect(tile("Escritório")).toContain("2 de 2 ligados"); // plug and light
  });

  test("a sensor or an offline device is never counted as on", () => {
    expect(tile("Cozinha")).toContain("1 de 2 ligados");
    const base = { kind: "light", on: true, source: "provider" } as const;
    expect(isTurnedOn({ ...base, online: true })).toBe(true);
    expect(isTurnedOn({ ...base, online: false })).toBe(false);
  });
});
