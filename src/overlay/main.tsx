// Standalone EveryScreen page: used on tabs Chrome doesn't let extensions run
// on (chrome:// pages, the Web Store), and for `npm run dev`.
import "../styles.css";
import { configureRoot } from "@/lib/root";
import { normalizeUrl } from "@/lib/url";
import { useWorkspace } from "@/store/workspace";
import { mountApp } from "./mount";

const requested = new URLSearchParams(window.location.search).get("url");
const parsed = requested ? normalizeUrl(requested) : null;
useWorkspace.setState({ url: parsed?.ok ? parsed.url : "" });
configureRoot({ root: document, themeTarget: document.documentElement, inPage: false, onClose: () => window.close() });
mountApp(document.getElementById("root")!, { standalone: true, portalContainer: null });
