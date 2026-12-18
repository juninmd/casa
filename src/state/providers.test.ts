import { describe, expect, mock, test } from "bun:test";
import type { DeviceDto, ProviderView } from "../platform/providers";

const provider: ProviderView = {
  id: "p1",
  kind: "tapo",
  label: "Sala",
  hosts: ["192.168.0.5"],
  allowSelfSigned: false,
  hasCredentials: true,
};
const device: DeviceDto = {
  id: "d1",
  providerId: "p1",
  name: "Lâmpada",
  kind: "light",
  on: true,
  online: true,
  controllable: true,
  detail: null,
};

let providers: ProviderView[] = [provider];
let pending: Array<
  (r: { devices: DeviceDto[]; errors: { providerId: string; message: string }[] }) => void
> = [];

mock.module("../platform/providers", () => ({
  errText: (e: unknown) => String(e),
  listProviders: async () => providers,
  removeProvider: async () => {
    providers = [];
  },
  saveProvider: async () => provider,
  setPower: async () => {},
  // Each poll stays in flight until the test resolves it.
  listDevices: () =>
    new Promise((resolve) => {
      pending.push(resolve as never);
    }),
}));

const { useProviders } = await import("./providers");
const { useStore } = await import("./store");

describe("providers refresh", () => {
  test("a poll in flight when the last provider is removed cannot bring its devices back", async () => {
    useProviders.setState({ providers: [provider] });
    const inFlight = useProviders.getState().refresh();

    providers = [];
    useProviders.setState({ providers: [] });
    await useProviders.getState().refresh(); // what remove() -> load() ends up doing

    pending[0]?.({ devices: [device], errors: [] });
    await inFlight;

    expect(useStore.getState().entities.some((e) => e.source === "provider")).toBe(false);
    expect(useProviders.getState().refreshing).toBe(false);
  });

  test("a stale poll cannot overwrite a newer poll's provider errors", async () => {
    pending = [];
    useProviders.setState({ providers: [provider], errors: {}, refreshing: false });
    const older = useProviders.getState().refresh();
    const newer = useProviders.getState().refresh();

    pending[1]?.({ devices: [device], errors: [] });
    await newer;
    pending[0]?.({
      devices: [device],
      errors: [{ providerId: "p1", message: "timeout" }],
    });
    await older;

    expect(useProviders.getState().errors).toEqual({});
  });
});
