import { Spinner } from "@juninmd/sonido";
import { lazy, Suspense, useEffect, useState } from "react";
import { HomePage } from "./pages/HomePage";
import { useProviders } from "./state/providers";
import { useStore } from "./state/store";
import { Ambient } from "./ui/Ambient";
import { type PageId, Shell } from "./ui/Shell";
import { useSpotlight } from "./ui/useSpotlight";

// Secondary screens load on first visit, keeping the initial bundle focused on Home.
const NetworkPage = lazy(() =>
  import("./pages/NetworkPage").then((m) => ({ default: m.NetworkPage })),
);
const ProvidersPage = lazy(() =>
  import("./pages/ProvidersPage").then((m) => ({ default: m.ProvidersPage })),
);
const AutomationsPage = lazy(() =>
  import("./pages/AutomationsPage").then((m) => ({ default: m.AutomationsPage })),
);
const EnergyPage = lazy(() =>
  import("./pages/EnergyPage").then((m) => ({ default: m.EnergyPage })),
);
const RoadmapPage = lazy(() =>
  import("./pages/RoadmapPage").then((m) => ({ default: m.RoadmapPage })),
);

const REFRESH_MS = 30_000;
/** Well under a minute, so a rule runs in the minute it names even if a timer is late. */
const CLOCK_MS = 10_000;

export function App() {
  const [page, setPage] = useState<PageId>("home");
  const { load, refresh, providers } = useProviders();

  useSpotlight();
  // After the first orchestrated entrance, cards stop replaying it on every re-render.
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.classList.add("booted"), 1600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Time rules run while the app is open, on any screen and with the window minimized.
  useEffect(() => {
    const t = setInterval(() => useStore.getState().tick(new Date()), CLOCK_MS);
    return () => clearInterval(t);
  }, []);

  // Poll only while the window is visible and there is something to poll.
  useEffect(() => {
    if (providers.length === 0) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [providers.length, refresh]);

  return (
    <>
      <Ambient />
      <Shell page={page} onNavigate={setPage}>
        <Suspense
          fallback={
            <div
              className="grid min-h-60 place-items-center"
              role="status"
              aria-label="Carregando página"
            >
              <Spinner size={22} />
            </div>
          }
        >
          {page === "home" && <HomePage onOpenProviders={() => setPage("providers")} />}
          {page === "network" && <NetworkPage />}
          {page === "providers" && <ProvidersPage />}
          {page === "auto" && <AutomationsPage />}
          {page === "energy" && <EnergyPage />}
          {page === "roadmap" && <RoadmapPage />}
        </Suspense>
      </Shell>
    </>
  );
}
