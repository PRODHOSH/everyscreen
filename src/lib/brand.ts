/** Single place for product naming, so a rename touches one file (plus docs). */
export const BRAND = {
  name: "EveryScreen",
  tagline: "See your site on every screen.",
  repo: "https://github.com/PRODHOSH/everyscreen",
  issues: "https://github.com/PRODHOSH/everyscreen/issues",
  site: "https://everyscreen.pages.dev",
  privacy: "https://everyscreen.pages.dev/privacy",
} as const;

/** Prefix for the iframe `name` that lets the in-frame agent recognise a preview frame. */
export const FRAME_NAME_PREFIX = "everyscreen:";
