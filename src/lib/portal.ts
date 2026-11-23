import { createContext, useContext } from "react";

/** Popups (tooltips, menus, dialogs) must render inside the UI's shadow root. */
export const PortalContainerContext = createContext<HTMLElement | null>(null);
export const usePortalContainer = () => useContext(PortalContainerContext) ?? undefined;
