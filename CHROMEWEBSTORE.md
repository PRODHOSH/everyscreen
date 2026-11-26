# Chrome Web Store listing

Everything needed in the [developer dashboard](https://chrome.google.com/webstore/devconsole), ready to paste. Last updated 23 November 2026 for version 1.0.0.

## Upload

```bash
npm ci && npm run build && npm test && npm run zip
```

Upload `release/everyscreen-1.0.0.zip`. The zip script refuses an e2e build, so it can never ship with extra permissions.

## Store listing

**Name:** EveryScreen

**Summary (132 chars max):**
> Preview the page you're on as an iPhone, Android phone, iPad, MacBook, Windows laptop, TV or watch. Real viewports, side by side.

**Category:** Developer Tools · **Language:** English

**Description:**

> EveryScreen shows the page you're on inside real-size devices, so you can check a layout on phones, tablets, laptops and big screens without leaving the tab.
>
> Click the toolbar button on any page, including localhost, and the page opens inside an iPhone, Galaxy, Pixel, iPad, MacBook, Windows laptop, iMac, TV or watch. Pick another device from the list, or press + to put up to four side by side.
>
> WHAT YOU GET
> • 100 devices in their real colours: iPhone 18 Pro Max, iPhone 18 Pro, iPhone Duo (which folds and unfolds), iPhone 17 and earlier, Galaxy S26 Ultra, Z Fold8 (folds too) and Flip8, Pixel 11, OnePlus, Xiaomi, Nothing, Oppo, vivo and Motorola phones, every current iPad, Android tablets, MacBook Neo, Air and Pro, Dell, HP, Lenovo and Surface laptops, iMac, monitors, Samsung and LG TV browsers, Apple Watch Series 12 and Ultra 4 with every band, Galaxy Watch, Apple HomeView and Echo Show
> • Each device opens at its real screen size, pixel ratio and user agent, so websites serve the same layout they'd send to that device
> • Status bars, the Mac menu bar and the Windows taskbar take their real space
> • Realistic device frames in each model's own colours, like Burgundy iPhone 18 Pro or Citrus MacBook Neo
> • Stays on as you browse: type a new address and the devices come along, until you close it
> • You stay signed in to the site inside the preview
> • Side-by-side comparison with links and scrolling kept in sync
> • Screenshots of the visible screen or the whole page, with or without the frame
> • One-click screen recording of a device with pause, page sound and microphone controls, saved as MP4, WebM or GIF
> • Screenshots as PNG, JPEG or WebP, or copied to the clipboard
> • Touch cursor and drag-to-scroll for phones and tablets
> • Your own custom devices, with JSON import and export
> • Keyboard shortcuts for everything
>
> PRIVATE BY DESIGN
> No account, no analytics, no tracking. The pages you preview, your screenshots and your recordings never leave your computer. EveryScreen only runs on a tab after you click its button.
>
> FREE AND OPEN SOURCE
> MIT licensed. Source code, device list and issue tracker: github.com/PRODHOSH/everyscreen
>
> Device names are trademarks of their owners and are used only to describe screen sizes. EveryScreen isn't affiliated with any device maker.

## Graphics

| Asset | File |
|---|---|
| Icon 128×128 | `store/icon-128.png` |
| Screenshots 1280×800 | `store/1-iphone.png`, `store/2-compare.png`, `store/3-macbook.png`, `store/4-devices.png`, `store/5-settings.png` |
| Small promo tile 440×280 | `store/promo-440x280.png` |

## Privacy practices tab

**Single purpose:**
> Show the current web page inside simulated device screens (phones, tablets, laptops, TVs and watches) so the user can check how it looks at those sizes.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `activeTab` | When the user clicks the toolbar button, EveryScreen needs temporary access to that one tab to show its device preview on top of the page. It does nothing on any tab the user hasn't clicked it on. |
| `scripting` | Injects the preview interface into the tab the user clicked, and re-injects it when that tab loads a new page while the user has EveryScreen turned on there. |
| `declarativeNetRequestWithHostAccess` | Adds a session rule limited to sub-frames of the tab where the preview is open. It removes X-Frame-Options and Content-Security-Policy response headers so the page can be displayed inside the device frame, and sets the User-Agent and client-hint request headers to the selected device so the site serves that device's layout. Some sites (for example github.com) also list only third-party hosts in their own page's CSP frame-src, which blocks every preview frame of the same site. When EveryScreen is opened it requests the page's response headers once (credentials omitted) to check this. Only when the page's CSP blocks its own origin as a frame, or the browser reports such a frame-src violation in the tab where EveryScreen is open, does the extension add a second session rule, limited to that tab's main frame, that removes the page's Content-Security-Policy header, and reload the page once. Both rules are removed when the preview closes or the tab closes, and never affects normal browsing. |
| `storage` | Stores the user's settings, recently used devices, starred devices and custom devices locally. |
| `contextMenus` | Adds a "Preview this page on other devices" item to the page's right-click menu. |
| `tabCapture` | When the user presses Record in EveryScreen, captures that tab so the device preview can be recorded without showing Chrome's screen-share picker. Never used unless the user starts a recording. |
| `web_accessible_resources` (recording.html only) | When a recording stops, its save page (preview, MP4, WebM, GIF) opens as a pop-up inside the EveryScreen view on the page, instead of a separate window. Only this one page is exposed; it reads the recording from the extension's own storage. |
| `offscreen` | Hosts the recorder (MediaRecorder, cropping to the device, mixing page sound and the optional microphone) because service workers can't use media APIs. Closed when the recording stops. |
| Host permissions (`<all_urls>`) | The extension displays the current website inside simulated device screens. Many sites send X-Frame-Options or CSP frame-ancestors headers, and pages often redirect or link to other domains (for example apple.com to tv.apple.com). Host access lets the tab-scoped session rule above remove those headers and set the device user agent for whichever site the preview frame loads, so it shows instead of "refused to connect". It also lets a content script run in preview frames to keep several devices in sync (scroll and navigation) and to emulate touch and pixel ratio. `<all_urls>` rather than only http/https is required by chrome.tabs.captureVisibleTab, which takes screenshots of the device (and the frame used by the fold animation) after the user has navigated away from the page where they clicked the toolbar button. Content scripts still only match http and https pages. That content script checks for EveryScreen's own frame name and exits immediately on every other page. No page content is read, stored or transmitted. |

**Remote code:** No, I am not using remote code. All JavaScript is bundled in the package.

**Data usage:** Check none of the boxes. The extension doesn't collect any of the listed data types.

Certify:
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://everyscreen.pages.dev/privacy

**Homepage URL:** https://everyscreen.pages.dev

**Support URL:** https://github.com/PRODHOSH/everyscreen/issues

## Before you submit

- [ ] `npm run build && npm test && npm run test:e2e` all pass
- [ ] `npm run zip` (not an e2e build; the script checks)
- [ ] Load `dist/` unpacked in a clean Chrome profile and try it on a normal site, localhost and a Chrome page
- [ ] The website is deployed and `/privacy` loads
- [ ] Version in `package.json` matches the changelog
- [ ] Screenshots are current

## Version history

| Version | Date | Notes |
|---|---|---|
| 1.0.0 | 2026-11-23 | First release. |
