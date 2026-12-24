import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DEMO_ENTITIES, DEMO_RULES } from "../data/demo";
import { useProviders } from "../state/providers";
import { useStore } from "../state/store";
import { AppPalette } from "./AppPalette";

describe("AppPalette", () => {
  test("renders navigable commands from the live house state", () => {
    useStore.setState({ entities: DEMO_ENTITIES, rules: DEMO_RULES, pending: {} });
    useProviders.setState({ providers: [], showDemo: true });

    const html = renderToStaticMarkup(
      <AppPalette open onClose={() => {}} onOpen={() => {}} onNavigate={() => {}} />,
    );

    expect(html).toContain("Buscar páginas, cenas e dispositivos…");
    expect(html).toContain("Ir para Início");
    expect(html).toContain("Aplicar cena Cinema");
    expect(html).toContain("Desligar Luz da sala");
    expect(html).not.toContain("Temperatura");
    expect(html).not.toContain("Atualizar dispositivos");
  });
});
