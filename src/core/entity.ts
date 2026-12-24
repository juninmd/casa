import type { Entity } from "./types";

/** Whether the UI is allowed to command this entity. LAN-imported devices stay read-only until integrated. */
export const canToggle = (e: Entity): boolean =>
  e.kind !== "sensor" &&
  (e.source === "demo" || (e.source === "provider" && !!e.controllable && e.online));
