<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo/wordmark-dark.svg">
  <img src="assets/logo/wordmark-light.svg" alt="EveryScreen" width="260">
</picture>

### See your site on every screen.

A free, open-source Chrome extension. Click it on any page (localhost too) and that page opens inside a real-size iPhone, Android phone, iPad, MacBook, Windows laptop, TV or watch.

[![Website](https://img.shields.io/badge/website-everyscreen.pages.dev-2f7cf6)](https://everyscreen.pages.dev)
[![CI](https://github.com/PRODHOSH/everyscreen/actions/workflows/ci.yml/badge.svg)](https://github.com/PRODHOSH/everyscreen/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f7cf6.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-2f7cf6?logo=googlechrome&logoColor=white)
![Devices](https://img.shields.io/badge/devices-100-2f7cf6)
![No tracking](https://img.shields.io/badge/tracking-none-2f7cf6)

[Website](https://everyscreen.pages.dev) · [Install](#install) · [Devices](#devices) · [How it works](#how-it-works) · [Contributing](CONTRIBUTING.md)

<br>

<img src="docs/screenshots/hero.png" alt="EveryScreen showing a site on a Burgundy iPhone 18 Pro and a Citrus MacBook Neo" width="100%">

</div>

## Why I built this

You finish a page on a laptop, it looks great, you ship it, and then someone sends a screenshot from their phone where the button is cut in half. DevTools' device mode helps, but it's one viewport at a time, it doesn't look like the device, and switching back and forth gets old fast. The paid tools that do this well cost more per month than most side projects make.

EveryScreen sits on top of the page you already have open. One click and you're looking at it on an iPhone 18 Pro. Two more and there's a Galaxy and an iPad next to it, scrolling together.

## What it does

- **Opens on the page you're on, and stays on.** No separate app or dashboard. Type a new address or follow a link and EveryScreen comes back on the new page with the same devices, until you press ×.
- **You stay signed in.** The preview is part of the page, so the site's cookies work as normal. No logging in again inside the phone.
- **Real viewports.** Each device uses its actual CSS size, pixel ratio and user agent, so servers send the phone layout and your media queries behave like on the device.
- **System bars included.** The iOS status bar, Android status bar, Mac menu bar and Windows taskbar take their space, so an iPhone 17 Pro gives your page 402×820, the same as Safari.
- **Works on sites that refuse to be framed.** Inside EveryScreen's own view only; normal browsing is never touched.
- **Up to four devices side by side**, with links and scrolling kept in step.
- **Realistic frames in real colours** drawn in CSS: Burgundy iPhone 18 Pro, Citrus MacBook Neo, every iMac colour, titanium and aluminium bands, Dynamic Island, notches, MacBook lid and deck, Dell, HP and ThinkPad marks, TV stands, watch crowns and straps. Pick a colour in Device info.
- **Foldables that fold.** iPhone Duo and Galaxy Z Fold8 close like a book with one click (or `U`): one half swings over on the hinge and you land on the cover screen.
- **Pick a colour under the device.** Every model's real finishes sit right below it. Apple Watch also gets its real bands: Sport Band, Sport Loop, Solo Loop, Milanese, Link Bracelet, Alpine, Trail and Ocean, each in its colours.
- **Page zoom inside the device**, like ⌘+ in Chrome, with presets or any value you type.
- **Screenshots** of the visible screen or the full page, as PNG, JPEG or WebP, or straight to the clipboard.
- **Screen recording that starts instantly**, cropped to the device: pause and resume, page sound and microphone on or off, then save as **MP4, WebM or GIF**.
- **Layouts like the real device.** Pages see the device's screen size (`screen.width`, `device-width` media queries), so sites like apple.com switch to their phone layout. iPads lay pages out like Safari's desktop mode and watches like watchOS.
- **Touch feel:** a finger-sized cursor and drag-to-scroll on phones and tablets.
- **Custom devices** with import and export as JSON.
- **Keyboard-first.** `D` devices, `R` rotate, `U` fold, `+`/`−` page zoom, `S` screenshot, `V` record, `Esc` close.
- **Share** EveryScreen with a teammate from the button under ×.
- **Private.** No account, no analytics, no server. [Privacy policy](PRIVACY.md).

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/compare.png" alt="iPhone 17 Pro, Pixel 11 Pro, Galaxy S26 Ultra and iPad Air side by side"><br><sub>Four devices, one page, each in its own colour, scrolling together.</sub></td>
    <td width="50%"><img src="docs/screenshots/picker.png" alt="The device picker"><br><sub>The picker. Each icon looks like the real thing; press <kbd>+</kbd> to add another device.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/folding.png" alt="iPhone Duo folding shut"><br><sub>iPhone Duo folding shut, like a book.</sub></td>
    <td width="50%"><img src="docs/screenshots/foldable.png" alt="iPhone Duo and Galaxy Z Fold8 open"><br><sub>iPhone Duo and Galaxy Z Fold8, open.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/watch.png" alt="Apple Watch Ultra 4 with an Alpine Loop, Series 12 and Apple HomeView"><br><sub>Watches with real bands, and Apple HomeView.</sub></td>
    <td width="50%"><img src="docs/screenshots/desktop.png" alt="iMac and ThinkPad with the Windows taskbar"><br><sub>iMac in Blue, ThinkPad with Windows.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/info.png" alt="Device info with colour picker"><br><sub>Device info: the sizes that matter, the colour, one copy button.</sub></td>
  </tr>
</table>

## Install

**From the Chrome Web Store.** Coming soon; the listing is in review.

**From source** (two minutes):

```bash
git clone https://github.com/PRODHOSH/everyscreen.git
cd everyscreen
npm install
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `dist` folder. Pin EveryScreen to the toolbar, open any page and click it.

> Chrome doesn't let extensions run on its own pages (`chrome://`, the Web Store, the new tab page). Clicking EveryScreen there opens a standalone preview where you can type any address, including `localhost:3000`.

## Devices

100 devices across six families, each in the colours it actually ships in. Apple sizes come from Apple's published logical resolutions. Everything else is worked out from the panel resolution and default display scaling, and the app marks those as **Estimated** so you know.

| Family | Devices |
|---|---|
| **iPhone** | 18 Pro Max, 18 Pro, iPhone Duo (folds), 17 Pro Max, 17 Pro, Air, 17, 17e, 16 series, 15 series, 14, 13, SE |
| **Android** | Galaxy S26 / S25 Ultra, Z Fold8, Z Flip8, A series · Pixel 11 / 10 · OnePlus 15, 13, Nord · Xiaomi 17, Redmi · Nothing Phone (3) · Oppo Find X9, Reno · vivo X300, V60 · Motorola razr, Moto G |
| **Tablets** | iPad Pro 13″ and 11″, iPad Air, iPad, iPad mini · Galaxy Tab S11 Ultra, S10 FE, A9+ · Pixel Tablet · Xiaomi Pad · OnePlus Pad · Lenovo Tab · Surface Pro |
| **Laptops** | MacBook Neo, MacBook Air M5 13″ and 15″, MacBook Pro 14″ and 16″, older Intel and M1 Macs · Dell XPS 13, Latitude · HP OmniBook · Surface Laptop · ThinkPad X1 Carbon · Zenbook · common 15.6″ and budget laptops · Chromebook |
| **Desktops** | iMac 24″, Studio Display, 24″ to 32″ monitors, 34″ and 49″ ultra-wides, a portrait kiosk |
| **TV, watch & home** | Samsung and LG TV browsers, Google TV · Apple Watch Series 12 and Ultra 4 (and 11 / Ultra 3) with every band, Galaxy Watch8 · Apple HomeView · Echo Show 5, 8, 11, 15 and 21 · Nest Hub Max · wall panels |

Devices without a real web browser (watches, smart speakers) are marked **No browser**. They're there to preview layouts made for those screens, not to pretend the device runs Chrome.

Missing one? [Request it](https://github.com/PRODHOSH/everyscreen/issues/new?template=device_request.yml), or add it yourself: it's one line of JSON (see [Contributing](CONTRIBUTING.md#adding-a-device)).

## How it works

```mermaid
flowchart LR
    A([You click EveryScreen]) --> B[Service worker]
    B -- "scripting" --> C["ui.js in the tab<br/>(shadow root)"]
    C --> E1["Device iframe<br/>same URL, same site"]
    C --> E2["Device iframe<br/>same URL, same site"]
    B -. "session rule,<br/>this tab's frames only" .-> E1
    B -. " " .-> E2
    B -- "tab stays on:<br/>re-open after navigation" --> C
```

1. Clicking the toolbar button injects EveryScreen's UI into **that tab** as a script. It renders inside a shadow root, so the website's CSS and scripts can't restyle or break it.
2. Each device is an `<iframe>` of the same URL at the device's exact viewport, scaled with a CSS transform. Because the frame is a direct, same-site child of the page, the site's cookies work and you stay signed in. The frame is drawn around it and never changes the viewport.
3. A `declarativeNetRequest` **session rule scoped to that tab's sub-frames** removes `X-Frame-Options`/`Content-Security-Policy` (so the page can be framed) and sets the selected device's `User-Agent` and client hints. The previews only start loading once the rule is in place.
4. The tab remembers EveryScreen is on (in session storage). When the page changes, EveryScreen re-opens with the same devices. Pressing × turns it off and removes the rule.
5. A small helper inside each preview frame reports navigation and scrolling, so devices stay in sync, and handles back, forward and full-page capture. It only obeys messages carrying this session's key and does nothing on any other page.

```mermaid
sequenceDiagram
    participant U as You
    participant O as Overlay
    participant SW as Service worker
    participant F as Device frames
    U->>O: Pick "Galaxy S26 Ultra"
    O->>SW: set-ua (Android Chrome UA)
    SW->>SW: update this tab's session rule
    O->>F: reload frame with new size
    F-->>O: hello / nav (via postMessage)
    U->>F: scroll in one device
    F-->>O: scroll ratio
    O->>F: scroll-to (other devices)
```

### Honest limits

- It's Chrome's engine wearing a phone costume. Layout, viewport, pixel ratio, user agent and touch match the device; Safari-only rendering bugs and real performance still need a real phone.
- CSS `@media (hover)` and `(pointer)` follow your real mouse. JavaScript's `matchMedia` reports touch correctly.
- If a link inside a preview goes to a *different* site, that site is third-party to the page you started on, so Chrome may not send its cookies there.

## Permissions

| Permission | Why |
|---|---|
| `activeTab` | Run on the tab you clicked, only after you click. |
| `scripting` | Add the EveryScreen view to that tab. |
| `declarativeNetRequestWithHostAccess` | In EveryScreen's preview frames only: allow framing and send the device user agent. |
| `storage` | Save settings and custom devices on this computer. |
| `contextMenus` | "Preview this page on other devices" in the right-click menu. |
| `tabCapture` | Record the preview without Chrome's "choose what to share" picker. Only when you press record. |
| `offscreen` | A hidden page that does the recording (cropping, mixing sound, encoding). |
| Access to websites (`http`/`https`) | Show any site inside the device frames, including after redirects and links to other sites, and run the sync helper in preview frames. It does nothing on any other page. |

No `tabs`, no `history`, no `cookies`, no remote code. Chrome shows the website access as "read and change all your data on all websites". That's the honest description of the capability, but EveryScreen never reads, stores or sends page content, and the header rule only ever applies inside its own preview frames.

## Development

```bash
npm install
npm run build        # type-check, build the extension into dist/
npm test             # unit tests (Vitest)
npm run test:e2e     # loads the real extension in Chromium (Playwright)
npm run zip          # release/everyscreen-<version>.zip for the Web Store
npm run dev          # the overlay UI as a web page, for quick styling work
```

```mermaid
flowchart TB
    subgraph src
      BG[background/<br/>service worker]
      CT[content/<br/>ui.ts · agent.js · agent-main.js]
      OV[overlay/<br/>React UI: stage, rail, panels, settings]
      CORE[core/<br/>preview engine, frames, capture, recording]
      DEV[devices/<br/>schema + data/*.json]
      ST[store/<br/>settings + state]
    end
    OV --> CORE --> DEV
    OV --> ST
    BG -.messages.- OV
    CORE -.postMessage.- CT
```

Built with React 19, TypeScript, Vite, Tailwind CSS 4, Base UI and Lucide. The smartwatch frames are 3D renders made with [Three.js](https://threejs.org) at build time (`npm run watch:render`); the extension ships the images, not Three.js. The UI components and design tokens come from the same design system as my other projects: Plus Jakarta Sans, a neutral palette, dark by default.

The marketing site in [`site/`](site) is plain HTML, CSS and a little JavaScript, deployed to [everyscreen.pages.dev](https://everyscreen.pages.dev) by Cloudflare Pages on every push to `main` (no build step; output folder `site`). Its device list comes from the extension's own data (`npm run site:data`), and its device pictures are real EveryScreen frames showing the site itself (`npm run site:shots`). Animation by [Motion](https://motion.dev) (MIT), type in Geist and Instrument Serif (OFL), brand icons from [Simple Icons](https://simpleicons.org) (CC0) and stickers from [Stick It Up](https://stickitupx.com) (MIT).

## Contributing

Device requests, bug reports and pull requests are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Adding a device is the easiest first contribution.

## License

[MIT](LICENSE). Device names are trademarks of their respective owners and are used only to describe screen sizes. EveryScreen isn't affiliated with Apple, Google, Samsung or any other maker.

