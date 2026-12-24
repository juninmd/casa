import oui from "../data/oui-iot.json";
import type { Classification, Host } from "./types";

const OUI = oui as Record<string, string>;

export function normalizeMac(mac: string): string {
  return mac.replace(/[^0-9a-f]/gi, "").toUpperCase();
}

export function vendorOf(mac: string | null): string {
  if (!mac) return "";
  return OUI[normalizeMac(mac).slice(0, 6)] ?? "";
}

/** Bit 1 of the first octet = locally administered (phones randomize their MAC per network). */
export function isPrivateMac(mac: string | null): boolean {
  if (!mac) return false;
  const first = Number.parseInt(normalizeMac(mac).slice(0, 2), 16);
  return Number.isFinite(first) && (first & 0b10) !== 0;
}

const has = (v: string, re: RegExp) => re.test(v);
const subnetOf = (ip: string) => ip.slice(0, ip.lastIndexOf("."));

/**
 * Heuristic fingerprint from MAC vendor + open ports + HTTP Server header.
 * It never authenticates to anything; every result is a hypothesis with its reasons.
 * `gateway` is this machine's default route; without it the router is guessed from its address.
 */
export function classify(host: Host, gateway?: string | null): Classification {
  const vendor = vendorOf(host.mac);
  const reasons: string[] = [];
  const ports = new Set(host.ports);
  const base = { vendor, reasons };
  const done = (c: Omit<Classification, "vendor" | "reasons">): Classification => ({
    ...c,
    ...base,
  });

  if (vendor) reasons.push(`OUI: ${vendor}`);
  if (host.ports.length) reasons.push(`portas abertas: ${host.ports.join(", ")}`);

  const known = !!gateway && subnetOf(gateway) === subnetOf(host.ip);
  if (known && host.ip === gateway) {
    reasons.push("gateway padrão deste computador");
    return done({ kind: "router", label: "Roteador/ONT", integration: "upnp", confidence: "alta" });
  }
  if (has(vendor, /tuya/i) || ports.has(6668)) {
    if (ports.has(6668)) reasons.push("6668 = protocolo local Tuya");
    return done({
      kind: "switch",
      label: "Dispositivo Tuya",
      integration: "tuya-local (precisa da local key)",
      confidence: has(vendor, /tuya/i) && ports.has(6668) ? "alta" : "média",
    });
  }
  if (host.server && /SHIP 2\.0/i.test(host.server)) {
    reasons.push("Server: SHIP 2.0 (assinatura Tapo/Kasa)");
    return done({
      kind: "switch",
      label: "Tomada/lâmpada TP-Link",
      integration: "tapo (KLAP, conta TP-Link)",
      confidence: has(vendor, /tp-link/i) ? "alta" : "média",
    });
  }
  if (ports.has(554)) {
    reasons.push("554 = RTSP (stream de vídeo)");
    return done({
      kind: "camera",
      label: has(vendor, /intelbras/i) ? "Câmera Intelbras" : "Câmera IP",
      integration: "rtsp/onvif",
      confidence: vendor ? "alta" : "média",
    });
  }
  // A guess by address: weaker than a service the host answers, stronger than the vendor alone.
  if (!known && /\.(1|254)$/.test(host.ip) && [80, 443, 1900].some((p) => ports.has(p))) {
    reasons.push("endereço típico de roteador na sub-rede");
    return done({
      kind: "router",
      label: "Roteador/ONT",
      integration: "upnp",
      confidence: "média",
    });
  }
  if (has(vendor, /amazon/i)) {
    if (ports.has(55443) || ports.has(8888)) {
      return done({
        kind: "speaker",
        label: "Echo / Alexa",
        integration: "alexa (nuvem)",
        confidence: "média",
      });
    }
    return done({
      kind: "media",
      label: "Dispositivo Amazon",
      integration: null,
      confidence: "baixa",
    });
  }
  if (has(vendor, /espressif/i)) {
    return done({
      kind: "sensor",
      label: "ESP32/ESP8266",
      integration: "esphome / mqtt",
      confidence: "média",
    });
  }
  if (has(vendor, /tp-link/i)) {
    return done({
      kind: "unknown",
      label: "Dispositivo TP-Link",
      integration: "tapo / omada",
      confidence: "baixa",
    });
  }
  if (has(vendor, /samsung|\blg\b/i)) {
    return done({
      kind: "media",
      label: "TV/eletro (Samsung/LG)",
      integration: "smartthings / webos",
      confidence: "baixa",
    });
  }
  // Last on purpose: a randomized MAC says nothing once the host answered something recognizable.
  if (isPrivateMac(host.mac) && !vendor) {
    reasons.push("MAC aleatório (privacidade do Wi-Fi)");
    return done({
      kind: "phone",
      label: "Celular/notebook",
      integration: null,
      confidence: host.ports.length ? "baixa" : "média",
    });
  }
  return done({ kind: "unknown", label: "Desconhecido", integration: null, confidence: "baixa" });
}
