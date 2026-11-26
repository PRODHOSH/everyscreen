# Privacy policy

_Last updated 23 November 2026. The same policy is published at <https://everyscreen.pages.dev/privacy>._

**EveryScreen does not collect, store, sell or send any personal data.** There is no account, no analytics, no telemetry and no server. Pages you preview, screenshots and recordings stay on your computer.

## What the extension stores

Your settings, the devices you used last, starred devices and any custom devices you create. They're saved with `chrome.storage.local` on your computer and are never synced or uploaded. While EveryScreen is on in a tab, it also remembers that (and the selected device's user agent) in session storage, which Chrome clears when the browser closes. Uninstalling the extension deletes everything.

## What happens when you use it

When you click the EveryScreen button, it opens over the current tab and loads that same page inside a device frame. Your browser requests the page directly from the website, as if you had opened it yourself. EveryScreen does not read, copy or transmit the page's content.

Screenshots and recordings are made on your computer and saved to your Downloads folder. While you decide how to save a recording, it's kept in the extension's local storage and deleted when you close the save pop-up. The microphone is used only if you turn it on during a recording.

## Permissions

| Permission | Why |
|---|---|
| `activeTab` | Run on the tab you clicked, only after you click. |
| `scripting` | Add the EveryScreen view on top of that tab. |
| `declarativeNetRequestWithHostAccess` | Inside EveryScreen's own preview frames only: remove the headers that stop a page being shown in a frame, and send the chosen device's user agent. A few sites (github.com, for example) also forbid frames in their own page; on those, and only in the tab where EveryScreen is open, it also lifts that page's frame rule until you close EveryScreen. To spot this when you open EveryScreen, it requests the page's headers once, without your cookies. Never applies to normal browsing. |
| `storage` | Save settings and custom devices on this computer. |
| `contextMenus` | Add "Preview this page on other devices" to the right-click menu. |
| `tabCapture` | Record the EveryScreen tab when you press record, without the share picker. Nothing is recorded otherwise. |
| `offscreen` | A hidden extension page that turns the capture into a video file on your computer. |
| Access to websites (`<all_urls>`) | Needed to show any site inside the device frames: the frame-only header rule has to apply to whichever site the preview lands on (including redirects and links to other sites), and a small helper runs in preview frames to keep devices in sync. On every other page the helper does nothing and returns immediately. It also lets EveryScreen picture the visible tab for screenshots and the fold animation without asking again after you navigate; those pictures stay on your computer. Chrome describes this as "read and change all your data on all websites"; EveryScreen doesn't read, store or send page content. |

## Website

The website is static and hosted on Cloudflare Pages. It sets no cookies and loads no analytics or third-party scripts. Cloudflare may keep standard request logs for security and reliability under [its privacy policy](https://www.cloudflare.com/privacypolicy/).

## Contact

Email [hello@prodhosh.me](mailto:hello@prodhosh.me) or [open an issue](https://github.com/PRODHOSH/everyscreen/issues) with any question.
