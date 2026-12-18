import { describe, expect, mock, test } from "bun:test";
import type { Host } from "../core/types";
import type { ScanMode } from "../platform/scan";

type ScanReply = { hosts: Host[]; mode: ScanMode };
let pending: Array<{
  resolve: (r: ScanReply) => void;
  reject: (e: unknown) => void;
}> = [];

mock.module("../platform/scan", () => ({
  scanLan: () =>
    new Promise<ScanReply>((resolve, reject) => {
      pending.push({ resolve, reject });
    }),
}));

const { useStore } = await import("./store");

const host = (ip: string): Host => ({ ip, mac: null, ports: [80], server: "SHIP 2.0" });
const ips = () => useStore.getState().scanned.map((s) => s.host.ip);

describe("store scan race", () => {
  test("a slower older scan cannot overwrite the newer results or clear scanning early", async () => {
    pending = [];
    const older = useStore.getState().scan("192.168.1");
    const newer = useStore.getState().scan("192.168.2");
    expect(useStore.getState().scanning).toBe(true);

    pending[1]?.resolve({ hosts: [host("192.168.2.11")], mode: "native" });
    await newer;
    expect(ips()).toEqual(["192.168.2.11"]);
    expect(useStore.getState().scanning).toBe(false);

    pending[0]?.resolve({ hosts: [host("192.168.1.1")], mode: "native" });
    await older;
    expect(ips()).toEqual(["192.168.2.11"]);
    expect(useStore.getState().scanning).toBe(false);
  });

  test("a stale scan failure does not surface over a newer successful scan", async () => {
    pending = [];
    const older = useStore.getState().scan("192.168.1");
    const newer = useStore.getState().scan("192.168.2");
    pending[1]?.resolve({ hosts: [host("192.168.2.11")], mode: "demo" });
    await newer;
    pending[0]?.reject(new Error("timeout"));
    await older;

    expect(ips()).toEqual(["192.168.2.11"]);
    expect(useStore.getState().scanError).toBeNull();
    expect(useStore.getState().scanMode).toBe("demo");
  });
});
