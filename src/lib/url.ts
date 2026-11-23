export type NormalizedUrl = { ok: true; url: string } | { ok: false; error: string };

const LOCAL_HOST = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\]|[\w-]+\.(?:local|localhost|test))(?::\d+)?(?:[/?#]|$)/i;
const IP_HOST = /^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:[/?#]|$)/;

/**
 * Turns what a person types into the address bar into a loadable URL.
 * "localhost:3000" → http://localhost:3000/, "example.com" → https://example.com/.
 * Only http(s) is allowed: other schemes cannot be framed or are unsafe to load.
 */
export function normalizeUrl(input: string): NormalizedUrl {
  const raw = input.trim();
  if (!raw) return { ok: false, error: "Type a URL to preview." };
  if (/\s/.test(raw) && !/^https?:\/\//i.test(raw)) return { ok: false, error: "That doesn't look like a URL." };
  let candidate = raw;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(raw)?.[1]?.toLowerCase();
  if (scheme && scheme !== "http" && scheme !== "https") {
    // "localhost:3000" parses as scheme "localhost"
    if (!LOCAL_HOST.test(raw)) return { ok: false, error: `${scheme}: URLs can't be previewed. Use an http or https address.` };
  }
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = (LOCAL_HOST.test(candidate) || IP_HOST.test(candidate) ? "http://" : "https://") + candidate.replace(/^\/\//, "");
  }
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, error: "Only http and https URLs can be previewed." };
    if (!u.hostname || (!u.hostname.includes(".") && u.hostname !== "localhost" && !u.hostname.startsWith("["))) {
      return { ok: false, error: "That doesn't look like a full address." };
    }
    if (u.username || u.password) return { ok: false, error: "URLs with embedded credentials aren't allowed." };
    return { ok: true, url: u.href };
  } catch {
    return { ok: false, error: "That doesn't look like a URL." };
  }
}

/** Short display form: drops the scheme and a trailing slash. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** Safe filename fragment for a URL, used for screenshot names. */
export function urlSlug(url: string): string {
  try {
    const u = new URL(url);
    return (u.hostname + u.pathname).replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "page";
  } catch {
    return "page";
  }
}
