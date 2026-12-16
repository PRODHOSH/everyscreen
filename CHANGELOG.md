# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [1.1.0] - 2026-12-16

### Fixed
- Sites whose own page forbids frames, like github.com, showed "This content is blocked" in every device, and links inside the device didn't move the address bar. EveryScreen now lifts that rule for the tab while it's on, opens the page you clicked, and the address bar follows.

- On some computers Chrome's tab ids are over two billion, and the rule that fixes sites like github.com was rejected ("Rule with id … has an invalid value"). Rules now get small ids of their own. EveryScreen also checks a page's frame rules as soon as it opens, so GitHub works from the first click, and recovers again if a page restored from cache brings the block back.
- The recording controls appeared in the video when they overlapped the device. While recording they now take the toolbar's place on the right, where no device ever sits, and open panels and messages close first.

### Changed
- A finished recording opens in a pop-up over the page (preview, Download MP4, Download WebM, Make a GIF) instead of a separate window, which on a Mac in full screen opened as a new tab.
- Apple Watch and Galaxy Watch are now 3D renders (made with Three.js when the extension is built): lit metal cases in each real colour, glass reflections over the live screen, a ridged Digital Crown, straps that curve away from you in any colour; the Ultra gets its titanium, raised rim, crown guard and orange Action button.
- New website: device pictures made with EveryScreen itself, brand logos, a live device library, animation, dark mode, and a maker section.

## [1.0.0] - 2026-11-23

First public release.

### Added
- One-click overlay on the current tab, with the page shown inside a real-size device.
- 100 devices, each in the colours it ships in: iPhone 18 Pro and iPhone Duo through iPhone SE; Galaxy, Pixel, OnePlus, Xiaomi, Nothing, Oppo, vivo and Motorola phones; iPads and Android tablets; MacBook Neo, Air and Pro; Windows laptops; iMac and monitors; TV browsers; watches and smart-home screens.
- Realistic CSS device frames in each model's real colours, with iOS, Android, macOS and Windows system bars and laptop brand marks.
- iPhone Duo and Galaxy Z Fold8 fold and unfold like a book: the real page lifts off and swings over a springy hinge with light and shadow. On the iPhone Duo the page blurs into the cover screen and comes into focus; on the Galaxy the cover screen simply switches on. Folded phones are drawn at their real size (same height as open), and the Fold8 uses its real wide 4:3 inner screen.
- EveryScreen stays on in a tab across pages until you close it, and keeps you signed in inside the preview.
- Share button.
- Instant recording with pause, page sound and microphone; save as MP4, WebM or GIF.
- Screenshots as PNG, JPEG or WebP, or copied to the clipboard.
- Pages see the device's screen size and device-width media queries, so desktop-first sites show their phone layout.
- Up to four devices side by side, with link and scroll sync.
- Device user agent and client hints sent to servers, plus pixel ratio and touch emulation in the page.
- Pages that refuse framing still render inside the preview.
- Screenshots (visible area or full page, PNG or JPEG) and WebM screen recording.
- Touch cursor and drag-to-scroll.
- Custom device builder with JSON import and export.
- Keyboard shortcuts for every action.
- Settings for devices, display, behaviour, capture and privacy.
- Standalone preview for pages where Chrome doesn't allow extensions.

[Unreleased]: https://github.com/PRODHOSH/everyscreen/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/PRODHOSH/everyscreen/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/PRODHOSH/everyscreen/releases/tag/v1.0.0
