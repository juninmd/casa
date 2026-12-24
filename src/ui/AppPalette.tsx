import { type Command, CommandPalette } from "@juninmd/sonido";
import {
  ArrowsClockwise,
  Broadcast,
  ChartLineUp,
  Clock,
  FilmSlate,
  House,
  Lightning,
  MapTrifold,
  Moon,
  Plugs,
  SignOut,
} from "@phosphor-icons/react";
import type { ComponentType, ReactNode } from "react";
import { useMemo } from "react";
import {
  buildPaletteItems,
  type PageId,
  type PaletteHandlers,
  type PaletteItem,
  runPaletteAction,
} from "../core/palette";
import { availableScenes } from "../data/demo";
import { useProviders, useVisibleEntities } from "../state/providers";
import { useStore } from "../state/store";
import { type IconProps, KIND_ICON } from "./kinds";

type Icon = ComponentType<IconProps & { "aria-hidden"?: boolean }>;

const PAGE_ICON: Record<PageId, Icon> = {
  home: House,
  network: Broadcast,
  providers: Plugs,
  auto: Lightning,
  energy: ChartLineUp,
  roadmap: MapTrifold,
};

const SCENE_ICON: Record<string, Icon> = {
  dormir: Moon,
  cinema: FilmSlate,
  sair: SignOut,
};

function iconOf(item: PaletteItem): ReactNode {
  const action = item.action;
  if (action.kind === "navigate") {
    const Icon = PAGE_ICON[action.page];
    return <Icon size={19} weight="duotone" aria-hidden />;
  }
  if (action.kind === "scene") {
    const Icon = SCENE_ICON[action.scene] ?? Moon;
    return <Icon size={19} weight="duotone" aria-hidden />;
  }
  if (action.kind === "toggle") {
    const Icon = KIND_ICON[action.entityKind];
    return <Icon size={19} weight="duotone" aria-hidden />;
  }
  if (action.kind === "time") return <Clock size={19} weight="duotone" aria-hidden />;
  return <ArrowsClockwise size={19} weight="duotone" aria-hidden />;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  onNavigate: (page: PageId) => void;
}

export function AppPalette({ open, onClose, onOpen, onNavigate }: Props) {
  const entities = useVisibleEntities();
  const hasProviders = useProviders((s) => s.providers.length > 0);
  const refresh = useProviders((s) => s.refresh);
  const rules = useStore((s) => s.rules);
  const pending = useStore((s) => s.pending);
  const applyScene = useStore((s) => s.applyScene);
  const toggle = useStore((s) => s.toggle);
  const fireTime = useStore((s) => s.fireTime);
  const scenes = useMemo(() => availableScenes(entities), [entities]);

  const commands = useMemo<Command[]>(() => {
    const handlers: PaletteHandlers = {
      navigate: onNavigate,
      applyScene,
      toggle,
      fireTime,
      refresh: () => void refresh(),
    };
    return buildPaletteItems({ entities, scenes, rules, hasProviders, pending }).map((item) => ({
      id: item.id,
      label: item.label,
      group: item.group,
      hint: item.hint,
      keywords: item.keywords,
      icon: iconOf(item),
      run: () => runPaletteAction(item.action, handlers),
    }));
  }, [
    entities,
    scenes,
    rules,
    hasProviders,
    pending,
    onNavigate,
    applyScene,
    toggle,
    fireTime,
    refresh,
  ]);

  return (
    <CommandPalette
      open={open}
      onClose={onClose}
      onOpen={onOpen}
      commands={commands}
      placeholder="Buscar páginas, cenas e dispositivos…"
      label="Buscar comandos"
      emptyText={(query) => `Nada encontrado para “${query}”.`}
    />
  );
}
