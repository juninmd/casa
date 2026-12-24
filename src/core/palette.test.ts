import { describe, expect, test } from "bun:test";
import { DEMO_ENTITIES, DEMO_RULES, SCENES } from "../data/demo";
import {
  buildPaletteItems,
  PAGES,
  type PaletteAction,
  type PaletteHandlers,
  runPaletteAction,
} from "./palette";
import type { Entity } from "./types";

const base = {
  entities: DEMO_ENTITIES,
  scenes: SCENES,
  rules: DEMO_RULES,
  hasProviders: false,
  pending: {},
};

describe("buildPaletteItems", () => {
  test("offers every page, available scene, enabled clock trigger and controllable device", () => {
    const items = buildPaletteItems(base);
    const byId = new Map(items.map((item) => [item.id, item]));

    expect(PAGES.every((p) => byId.has(`page:${p.id}`))).toBe(true);
    expect(items.find((i) => i.id === "page:auto")?.label).toBe("Ir para Automações");
    expect(items.filter((i) => i.group === "Cenas").map((i) => i.id)).toEqual([
      "scene:dormir",
      "scene:cinema",
      "scene:sair",
    ]);
    expect(items.filter((i) => i.group === "Ações").map((i) => i.id)).toEqual(["time:22:00"]);

    expect(byId.get("device:sala-luz")?.label).toBe("Desligar Luz da sala");
    expect(byId.get("device:sala-tv")?.label).toBe("Ligar TV");
    expect(byId.get("device:porta")?.label).toBe("Destrancar Porta de entrada");
    expect(byId.get("device:sala-luz")?.hint).toBe("Sala");

    // Sensors have no switchable state and must not be offered as commands.
    expect(byId.has("device:cozinha-temp")).toBe(false);
  });

  test("skips pending, read-only, offline and disabled-rule commands", () => {
    const entities: Entity[] = [
      ...DEMO_ENTITIES,
      {
        id: "p:readonly",
        name: "Sensor",
        kind: "lock",
        room: "Sala",
        on: false,
        online: true,
        source: "provider",
        controllable: false,
      },
      {
        id: "p:offline",
        name: "Tomada",
        kind: "switch",
        room: "Sala",
        on: false,
        online: false,
        source: "provider",
        controllable: true,
      },
      {
        id: "p:live",
        name: "Luz da mesa",
        kind: "light",
        room: "Sala",
        on: false,
        online: true,
        source: "provider",
        controllable: true,
      },
      {
        id: "lan-192.168.1.9",
        name: "TV (9)",
        kind: "media",
        room: "Rede",
        on: false,
        online: true,
        source: "lan",
      },
    ];
    const rules = [
      ...DEMO_RULES,
      {
        id: "manha",
        name: "07:00 desligada",
        enabled: false,
        trigger: { type: "time" as const, at: "07:00" },
        conditions: [],
        actions: [],
      },
    ];

    const items = buildPaletteItems({
      ...base,
      entities,
      rules,
      hasProviders: true,
      pending: { "sala-luz": true },
    });
    const ids = new Set(items.map((item) => item.id));

    expect(ids.has("device:sala-luz")).toBe(false);
    expect(ids.has("device:p:readonly")).toBe(false);
    expect(ids.has("device:p:offline")).toBe(false);
    expect(ids.has("device:lan-192.168.1.9")).toBe(false);
    expect(ids.has("device:p:live")).toBe(true);
    expect(ids.has("time:07:00")).toBe(false);
    expect(ids.has("time:22:00")).toBe(true);
    expect(ids.has("action:refresh")).toBe(true);
  });

  test("merges rules that share the same clock time into one command", () => {
    const rules = [
      ...DEMO_RULES,
      {
        id: "boa-noite-2",
        name: "22:00 tranca",
        enabled: true,
        trigger: { type: "time" as const, at: "22:00" },
        conditions: [],
        actions: [],
      },
    ];
    const items = buildPaletteItems({ ...base, rules });
    const timers = items.filter((item) => item.group === "Ações");
    expect(timers.map((item) => item.id)).toEqual(["time:22:00"]);
    expect(timers[0]?.keywords).toContain("22:00 tranca");
  });
});

describe("runPaletteAction", () => {
  test("routes each action kind to the matching handler", () => {
    const calls: string[] = [];
    const handlers: PaletteHandlers = {
      navigate: (page) => calls.push(`navigate:${page}`),
      applyScene: (id) => calls.push(`scene:${id}`),
      toggle: (id) => calls.push(`toggle:${id}`),
      fireTime: (at) => calls.push(`time:${at}`),
      refresh: () => calls.push("refresh"),
    };
    const actions: PaletteAction[] = [
      { kind: "navigate", page: "energy" },
      { kind: "scene", scene: "cinema" },
      { kind: "toggle", entity: "sala-tv", entityKind: "media" },
      { kind: "time", at: "22:00" },
      { kind: "refresh" },
    ];

    for (const action of actions) runPaletteAction(action, handlers);

    expect(calls).toEqual([
      "navigate:energy",
      "scene:cinema",
      "toggle:sala-tv",
      "time:22:00",
      "refresh",
    ]);
  });
});
