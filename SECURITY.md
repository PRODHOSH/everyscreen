# Security policy

## Supported versions

Only the latest release on the Chrome Web Store and the `main` branch get security fixes.

## Reporting a vulnerability

Please **don't open a public issue**. Use [GitHub's private vulnerability reporting](https://github.com/PRODHOSH/everyscreen/security/advisories/new) instead. Include what you found, how to reproduce it, and what an attacker could do with it.

You'll get a reply within 72 hours. Confirmed issues are fixed and released as soon as possible, and you'll be credited in the changelog unless you'd rather not be.

## Scope

Things we especially want to hear about:

- A website being able to talk to or control the EveryScreen overlay or service worker.
- The header rule that allows framing applying outside EveryScreen's own preview frames.
- The in-frame helper running, or leaking data, on pages that aren't EveryScreen previews.
- Any way the extension sends data off the user's machine.
