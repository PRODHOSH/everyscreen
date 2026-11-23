/**
 * Where the EveryScreen UI lives.
 *
 * In a tab it renders inside a shadow root attached to the page, so the
 * device frames are same-site children of the page (logins and cookies keep
 * working) while the page's CSS can't touch our UI. As a standalone extension
 * page it renders in its own document. Code that needs the UI's DOM goes
 * through here instead of `document`.
 */
type UiRoot = Document | ShadowRoot;

let root: UiRoot = typeof document !== "undefined" ? document : (undefined as unknown as Document);
let themeTarget: HTMLElement | null = typeof document !== "undefined" ? document.documentElement : null;
let inPage = false;
let closer: () => void = () => {};

export function configureRoot(opts: { root: UiRoot; themeTarget: HTMLElement; inPage: boolean; onClose: () => void }) {
  root = opts.root;
  themeTarget = opts.themeTarget;
  inPage = opts.inPage;
  closer = opts.onClose;
}

export const uiRoot = () => root;
export const uiThemeTarget = () => themeTarget;
/** True when running inside a web page (not as an extension page). */
export const isInPage = () => inPage;
export const closeUi = () => closer();

/** The focused element inside the UI, looking through the shadow boundary. */
export function uiActiveElement(): Element | null {
  return root.activeElement ?? null;
}

/** The element a keyboard event really came from (events retarget at shadow hosts). */
export function eventOrigin(e: Event): EventTarget | null {
  return e.composedPath()[0] ?? e.target;
}
