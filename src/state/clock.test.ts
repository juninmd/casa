import { beforeEach, describe, expect, test } from "bun:test";
import { minutesSince } from "../core/automation";
import { DEMO_ENTITIES, DEMO_RULES } from "../data/demo";
import { useStore } from "./store";

const at = (h: number, m: number, s = 0) => new Date(2026, 10, 1, h, m, s);
const on = (id: string) => useStore.getState().entities.find((e) => e.id === id)?.on;

describe("minutesSince", () => {
  test("lists each minute once, however late the timer is", () => {
    expect(minutesSince(at(21, 59, 50), at(21, 59, 59))).toEqual([]);
    expect(minutesSince(at(21, 59, 50), at(22, 0, 1))).toEqual(["22:00"]);
    expect(minutesSince(at(21, 58, 50), at(22, 0, 1))).toEqual(["21:59", "22:00"]);
    expect(minutesSince(at(23, 59), new Date(2026, 10, 2, 0, 0))).toEqual(["00:00"]);
  });

  test("after a sleep only the current minute counts, and a clock set back does nothing", () => {
    expect(minutesSince(at(20, 0), at(23, 30))).toEqual(["23:30"]);
    expect(minutesSince(at(22, 1), at(21, 0))).toEqual([]);
  });
});

describe("clock", () => {
  beforeEach(() => {
    useStore.setState({ entities: DEMO_ENTITIES, rules: DEMO_RULES, log: [] });
    useStore.getState().tick(at(21, 50));
    useStore.setState({ log: [] });
  });

  test("a 22:00 rule turns the lights off by itself, once", () => {
    useStore.getState().tick(at(21, 59, 55));
    expect(on("cozinha-luz")).toBe(true);
    useStore.getState().tick(at(22, 0, 5));
    expect(on("cozinha-luz")).toBe(false);
    expect(on("office-luz")).toBe(false);
    expect(useStore.getState().log[0]).toBe("Horário: 22:00");

    useStore.getState().toggle("cozinha-luz"); // turned back on within the same minute
    useStore.getState().tick(at(22, 0, 15));
    expect(on("cozinha-luz")).toBe(true);
  });

  test("a disabled rule does not run and leaves no trace in the log", () => {
    useStore.getState().toggleRule("boa-noite");
    useStore.getState().tick(at(21, 59));
    useStore.getState().tick(at(22, 0));
    expect(on("cozinha-luz")).toBe(true);
    expect(useStore.getState().log).toEqual([]);
  });
});
