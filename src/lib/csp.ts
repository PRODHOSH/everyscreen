/**
 * Does a page's Content-Security-Policy let it contain frames from its own site?
 *
 * github.com, for one, only allows frames from a couple of other hosts, so every
 * EveryScreen device on github.com would be blocked. The browser enforces every
 * policy it receives (several headers, or one header with comma-separated
 * policies), so all of them must allow it. `frame-src` falls back to `child-src`,
 * then `default-src`; no directive at all means anything goes.
 */
export function cspAllowsOwnFrames(header: string | null | undefined, pageUrl: string): boolean {
  if (!header) return true;
  let page: URL;
  try {
    page = new URL(pageUrl);
  } catch {
    return true;
  }
  return header.split(",").every((policy) => policyAllows(policy, page));
}

function policyAllows(policy: string, page: URL): boolean {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name && !directives.has(name.toLowerCase())) directives.set(name.toLowerCase(), values);
  }
  const sources = directives.get("frame-src") ?? directives.get("child-src") ?? directives.get("default-src");
  if (!sources) return true;
  return sources.some((s) => sourceMatches(s, page));
}

function sourceMatches(raw: string, page: URL): boolean {
  const s = raw.toLowerCase();
  if (s === "*" || s === "'self'") return true;
  if (s === page.protocol || (s === "https:" && page.protocol === "http:")) return true;
  if (s.startsWith("'")) return false; // 'none', nonces, hashes, keywords
  // host source: [scheme://]host[:port][/path]
  const m = s.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?([^/:]+)(?::(\d+|\*))?(\/.*)?$/);
  if (!m) return false;
  const [, scheme, host, port, path] = m;
  if (scheme && scheme !== page.protocol.slice(0, -1) && !(scheme === "http" && page.protocol === "https:")) return false;
  const hostOk = host.startsWith("*.") ? page.hostname.endsWith(host.slice(1)) : page.hostname === host;
  if (!hostOk) return false;
  if (port && port !== "*" && port !== (page.port || (page.protocol === "https:" ? "443" : "80"))) return false;
  // A path limits which pages may load; only a bare host (or "/") allows every page of the site.
  return !path || path === "/";
}
