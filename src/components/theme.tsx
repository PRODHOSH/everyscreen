import { useEffect } from "react";
import { Toaster as Sonner } from "sonner";
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { useWorkspace } from "@/store/workspace";
import { uiThemeTarget } from "@/lib/root";

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Applies the theme setting to <html> and follows the OS when set to "system". */
export function useApplyTheme(): "light" | "dark" {
  const theme = useWorkspace((s) => s.settings.theme);
  const resolved = theme === "system" ? (systemDark() ? "dark" : "light") : theme;
  useEffect(() => {
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && systemDark());
      const el = uiThemeTarget();
      if (!el) return;
      el.classList.remove("light", "dark");
      el.classList.add(dark ? "dark" : "light");
      el.style.colorScheme = dark ? "dark" : "light";
    };
    apply();
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  return resolved;
}

export function Toaster() {
  const resolved = useApplyTheme();
  return (
    <Sonner
      theme={resolved}
      position="bottom-left"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
    />
  );
}
