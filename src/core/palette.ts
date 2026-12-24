import type { Rule } from "./automation";
import { canToggle } from "./entity";
import type { Entity, Kind } from "./types";

export type PageId = "home" | "network" | "providers" | "auto" | "energy" | "roadmap";

export interface PageDef {
  id: PageId;
  label: string;
  short?: string;
  keywords: string;
}

export const PAGES: readonly PageDef[] = [
  { id: "home", label: "Início", keywords: "home casa painel dispositivos" },
  { id: "network", label: "Rede", keywords: "lan varredura radar hosts" },
  { id: "providers", label: "Provedores", short: "Contas", keywords: "contas tapo home assistant" },
  { id: "auto", label: "Automações", short: "Regras", keywords: "regras gatilhos automacoes" },
  { id: "energy", label: "Energia", keywords: "consumo kwh medidores" },
  { id: "roadmap", label: "Roadmap", keywords: "features recursos futuro" },
];

export type PaletteGroup = "Páginas" | "Cenas" | "Ações" | "Dispositivos";

export type PaletteAction =
  | { kind: "navigate"; page: PageId }
  | { kind: "scene"; scene: string }
  | { kind: "toggle"; entity: string; entityKind: Kind }
  | { kind: "time"; at: string }
  | { kind: "refresh" };

export interface PaletteItem {
  id: string;
  label: string;
  group: PaletteGroup;
  hint?: string;
  keywords?: string;
  action: PaletteAction;
}

export interface PaletteInput {
  entities: readonly Entity[];
  scenes: readonly { id: string; name: string }[];
  rules: readonly Rule[];
  hasProviders: boolean;
  pending: Record<string, true>;
}

export interface PaletteHandlers {
  navigate: (page: PageId) => void;
  applyScene: (id: string) => void;
  toggle: (id: string) => void;
  fireTime: (at: string) => void;
  refresh: () => void;
}

/** Builds the Ctrl+K command list from the current state: pages, scenes, clock/refresh actions and tappable devices. */
export function buildPaletteItems({
  entities,
  scenes,
  rules,
  hasProviders,
  pending,
}: PaletteInput): PaletteItem[] {
  const items: PaletteItem[] = [];

  for (const page of PAGES) {
    items.push({
      id: `page:${page.id}`,
      label: `Ir para ${page.label}`,
      group: "Páginas",
      keywords: page.keywords,
      action: { kind: "navigate", page: page.id },
    });
  }

  for (const scene of scenes) {
    items.push({
      id: `scene:${scene.id}`,
      label: `Aplicar cena ${scene.name}`,
      group: "Cenas",
      keywords: `cena scene preset ${scene.name}`,
      action: { kind: "scene", scene: scene.id },
    });
  }

  const times = new Map<string, string[]>();
  for (const rule of rules) {
    if (!rule.enabled || rule.trigger.type !== "time") continue;
    const at = rule.trigger.at;
    times.set(at, [...(times.get(at) ?? []), rule.name]);
  }
  for (const [at, names] of times) {
    items.push({
      id: `time:${at}`,
      label: `Simular relógio ${at}`,
      group: "Ações",
      keywords: `tempo hora agendador ${names.join(" ")}`,
      action: { kind: "time", at },
    });
  }

  if (hasProviders) {
    items.push({
      id: "action:refresh",
      label: "Atualizar dispositivos",
      group: "Ações",
      hint: "Provedores",
      keywords: "sincronizar recarregar atualizar provedores",
      action: { kind: "refresh" },
    });
  }

  for (const entity of entities) {
    if (pending[entity.id] || !canToggle(entity)) continue;
    const verb =
      entity.kind === "lock"
        ? entity.on
          ? "Destrancar"
          : "Trancar"
        : entity.on
          ? "Desligar"
          : "Ligar";
    items.push({
      id: `device:${entity.id}`,
      label: `${verb} ${entity.name}`,
      group: "Dispositivos",
      hint: entity.room,
      keywords: `${entity.name} ${entity.room} ${entity.kind} dispositivo`,
      action: { kind: "toggle", entity: entity.id, entityKind: entity.kind },
    });
  }

  return items;
}

export function runPaletteAction(action: PaletteAction, handlers: PaletteHandlers): void {
  switch (action.kind) {
    case "navigate":
      handlers.navigate(action.page);
      break;
    case "scene":
      handlers.applyScene(action.scene);
      break;
    case "toggle":
      handlers.toggle(action.entity);
      break;
    case "time":
      handlers.fireTime(action.at);
      break;
    case "refresh":
      handlers.refresh();
      break;
  }
}
