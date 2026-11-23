# Contributing to EveryScreen

Thanks for helping. Small, focused pull requests get merged fastest.

## Setup

```bash
npm install
npm run build      # builds dist/, then load it from chrome://extensions → Load unpacked
npm test           # unit tests
npm run test:e2e   # end-to-end tests against the real extension (downloads Chromium once)
```

After changing code, run `npm run build` again and press the reload icon on the EveryScreen card in `chrome://extensions`.

## Adding a device

Devices live in [`src/devices/data`](src/devices/data), one JSON file per family. Each file has `defaults` shared by its devices, so a new phone is usually one line:

```json
{ "id": "pixel-12-pro", "name": "Pixel 12 Pro", "manufacturer": "Google", "family": "Google Pixel", "year": 2027,
  "viewport": { "width": 427, "height": 952 }, "devicePixelRatio": 3 }
```

- `viewport` is the **CSS** size in the device's default orientation (portrait for phones), not the panel resolution. Panel ÷ pixel ratio = viewport.
- Set `"specConfidence": "verified"` only if the maker publishes the logical resolution (Apple does). Otherwise leave the file default, `estimated`.
- Pick a `frame.style` that matches the hardware: `island`, `notch`, `punch-hole`, `foldable`, `home-button`, `tablet`, `laptop`, `monitor`, `imac`, `tv`, `smart-display`, `watch`, `round`, `speaker`.
- Products with no web browser (watches, speakers) get `"kind": "interface-preview"` and a `note` saying so.
- Add a source for the numbers in your PR description.

`npm test` validates every device, so it catches typos, duplicate ids and impossible sizes.

## Code style

- TypeScript strict mode, no `any`.
- UI uses the components in `src/components/ui` and the tokens in `src/styles.css`. Don't add new colours; use the existing tokens.
- No network requests from the extension, no analytics, no remote code. Pull requests that add them won't be merged.
- New permissions need a very good reason and an update to `PRIVACY.md`, `CHROMEWEBSTORE.md` and `site/privacy.html`.

## Commits and pull requests

- One change per PR. Describe what a user will notice.
- Add or update tests for behaviour changes.
- Add a line to the `Unreleased` section of `CHANGELOG.md`.

## Releasing (maintainers)

1. Bump `version` in `package.json` and move the changelog entries under the new version.
2. Tag: `git tag v1.2.3 && git push --tags`. The release workflow builds, tests and attaches the zip to a GitHub release.
3. Upload that zip in the Chrome Web Store developer dashboard.
