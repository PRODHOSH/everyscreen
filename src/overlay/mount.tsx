import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PortalContainerContext } from "@/lib/portal";
import { App } from "./App";

/** Renders the EveryScreen UI into `container`. Returns an unmount function. */
export function mountApp(container: HTMLElement, opts: { standalone: boolean; portalContainer: HTMLElement | null }) {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <PortalContainerContext.Provider value={opts.portalContainer}>
        <App standalone={opts.standalone} />
      </PortalContainerContext.Provider>
    </StrictMode>,
  );
  return () => root.unmount();
}
