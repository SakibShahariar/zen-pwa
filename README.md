# Zen PWA

A [Sine](https://github.com/CosmoCreeper/Sine) mod that turns Zen Browser's Taskbar Tab windows into compact, app-style web app windows: a custom headerbar instead of browser chrome, a Helium-inspired Tools menu, keyboard shortcuts, custom app names and icons, and smarter handling of external links. Ordinary Zen windows are unchanged.

## Features

### App-style headerbar

- Replaces the browser toolbar and unused sidebar chrome in Taskbar Tab windows with a slim 40px headerbar above the website content.
- Shows the site's favicon as a monochrome silhouette painted with Zen's accent color (`--zen-primary-color`), next to the accent-colored page title. Transparent favicons (including monochrome SVG logos) render as clean logo silhouettes; favicons with opaque backgrounds may appear as a filled square or tile. With no favicon, an accent-colored symbolic fallback icon is shown instead.
- Long titles truncate instead of pushing the window controls out of view, and the headerbar stays usable at narrow window widths.
- The empty headerbar area is draggable. Minimize, maximize/restore, and close use circular GNOME/Adwaita-style vector buttons that call the browser window's native methods; their order is fixed because the script cannot read GNOME's `button-layout` setting.
- An animated loading indicator runs along the bottom edge of the headerbar while a page loads.
- Theme-aware throughout: Zen's toolbar surface and text tokens for the chrome, with the active accent color reserved for the title, icons, and hover/pressed/focus states.

### Tools menu

A compact popup, styled after Helium's menu, with accent-colored icons and hover washes over neutral labels and separators:

- **App info** header with the app icon and the site host right-aligned (informational, not an action).
- **Back / Forward / Reload** navigation row. Reload becomes Stop while a page is loading; Back and Forward are disabled when there is no history entry.
- **Copy URL** (shortcut hint shown at right) with a success or error toast; disabled on non-HTTP(S) pages.
- **Open in Zen Window**; disabled on non-HTTP(S) pages.
- **Site Permissions…** opens the native permissions panel for the current site inside the Taskbar Tab window — no separate regular window — using the app's actual site session. Older builds fall back to the legacy identity popup; if neither is available, a toast explains instead.
- **Downloads** opens `about:downloads` in a regular Zen window; downloads keep using Zen/Firefox's normal pipeline.
- **Check Manifest** reports the linked Web App Manifest result in place: `Manifest: detected`, `Manifest: incomplete` (the tooltip lists which fields are missing — app name, start URL, icons, display mode), `Manifest: not found`, `Manifest: not a web page`, or `Manifest: unreadable`. This is informational and does not claim a site is installable.
- **Uninstall {app}…** (Linux only) is labeled with the app's short name — the custom name if one is set, otherwise the first segment of the initial page title (for example, `kisskh | Asian TV` becomes “Uninstall kisskh…”). Confirming removes only the matching Taskbar Tab `.desktop` launcher (parsed from quoted `Exec` arguments, including `XDG_DATA_HOME` locations), then closes the app window. The browser profile, website data, and downloads are preserved.
- **Settings** submenu with **App Name…**, **App Icon…**, and **Reset App**.

Unavailable actions stay visible but dimmed rather than disappearing.

### Keyboard shortcuts

Active only in Taskbar Tab windows:

| Shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>L</kbd> | Copy the current URL (with toast feedback) |
| <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> | Back / forward, when history is available |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>R</kbd> or <kbd>F5</kbd> | Reload |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> | Reload bypassing the cache |
| <kbd>Esc</kbd> | Stop an active load |

### Custom app name and icon

- Open Tools → Settings to customize each Taskbar Tab app's name and icon.
- Choose a local image file as the app icon; the website favicon remains the default when no custom icon is set.
- Customizations are saved in the browser profile and persist across restarts.
- Apps are identified by their initial HTTP(S) launch URL (origin and path), so different app paths on one site keep separate identities.
- Reset App returns to the website defaults.

### External links

- Ordinary same-origin links stay inside the Taskbar Tab app.
- Links to a different HTTP(S) origin open in a regular Zen window, reusing an existing regular window when available.
- Links explicitly targeting a new browsing context (for example, `target="_blank"`) open in a regular Zen window, even on the same origin.
- Downloads and non-HTTP(S) protocols keep the browser's normal handling.

### Open in Zen Window (page context menu)

- Adds **Open in Zen Window** to Taskbar Tab page context menus.
- Opens the current HTTP or HTTPS page in a regular Zen window, in a new tab.
- Reuses an already-open regular Zen window when one exists, and creates one first when the Taskbar Tab is the only browser window.
- The action remains visible but is disabled for pages that are not HTTP or HTTPS.
- Ordinary Zen windows do not receive the custom menu item.

## Requirements

- Zen Browser with Sine installed.
- Firefox Web Apps / Taskbar Tabs support available in your Zen build.
- The preference `browser.taskbarTabs.enabled` set to `true`.
- **Enable installing JS from unofficial sources** in Sine.

Zen may disable the Taskbar Tabs preference by default. If the feature is unavailable, open `about:config`, find `browser.taskbarTabs.enabled`, set it to `true`, and restart Zen. Availability and the way web apps are launched depend on the Zen build and operating system.

## Install with Sine

1. Install [Sine](https://github.com/CosmoCreeper/Sine) in Zen Browser.
2. Open Zen Settings → Sine Mods.
3. Add the repository `SakibShahariar/zen-pwa` and install **Zen PWA**.
4. Enable **Enable installing JS from unofficial sources** in Sine.
5. Fully restart Zen if Sine requests it.
6. Enable Firefox Taskbar Tabs as described under [Requirements](#requirements), if they are not already enabled.

The root manifest registers both the stylesheet and the JavaScript headerbar/context-menu behavior.

## How to test

Please test with at least one Taskbar Tab window and an ordinary Zen window open.

### Headerbar and Tools menu

- [ ] A headerbar appears above the website content in the Taskbar Tab window.
- [ ] Default page title and favicon appear when no customization exists.
- [ ] The empty headerbar area can be used to drag the window.
- [ ] Minimize, maximize/restore, and close all work.
- [ ] Long titles truncate instead of pushing the controls out of view, and the headerbar remains usable at narrow window widths.
- [ ] The Tools menu opens compactly, with accent icons and hover washes, neutral labels/separators, and the site host right-aligned on the App info row.
- [ ] The navigation row changes Reload to Stop while a page is loading; Stop cancels the load. Back/Forward disable without history.
- [ ] The headerbar shows a loading indicator during navigation and removes it when loading finishes.
- [ ] `Ctrl+L` copies the current URL and shows the copy confirmation toast.
- [ ] `Alt+Left/Right` navigate backward/forward.
- [ ] `Ctrl+R` and `F5` reload; `Ctrl+Shift+R` bypasses the cache; `Esc` stops an active load.
- [ ] Site Permissions… opens the native permissions panel for the current site inside the Taskbar Tab window, without a separate regular window.
- [ ] Downloads opens `about:downloads` in a regular Zen window; downloads behave normally.
- [ ] On Linux, the Uninstall item is labeled with the short app name (custom name if set, otherwise the first title segment) and its confirmation dialog uses the same name; confirming removes only the matching desktop launcher, then closes the Taskbar Tab window; website data remains.
- [ ] Check Manifest reports `Manifest: detected`, `Manifest: incomplete` (with missing fields named in the tooltip), `Manifest: not found`, `Manifest: not a web page`, or `Manifest: unreadable`, as appropriate.
- [ ] Open Tools → Settings and verify the submenu and each action have distinct symbolic icons.
- [ ] Set a custom app name and verify it persists after navigation and restart.
- [ ] Choose a custom icon and verify it replaces the favicon after restart.
- [ ] Reset App and verify the website defaults return.
- [ ] Ordinary Zen windows are unchanged.

### Context-menu action and links

- [ ] Right-clicking a normal web page in a Taskbar Tab shows **Open in Zen Window**.
- [ ] Choosing the action opens the same page in an existing regular Zen window.
- [ ] With no regular Zen window open, choosing the action creates one and opens the page there.
- [ ] The action is disabled on non-HTTP(S) pages.
- [ ] Ordinary Zen windows do not receive the custom menu item.
- [ ] Same-origin links stay inside the Taskbar Tab app.
- [ ] External HTTP(S) links open in a regular Zen window.
- [ ] `target="_blank"` links open in a regular Zen window.
- [ ] Download links retain normal browser handling.
- [ ] Multiple Taskbar Tab windows each get one menu item, without duplicates.

If something is wrong, report your Zen version, Sine version, operating system, window layout, and a screenshot. The headerbar is injected into browser chrome and should be checked against the Zen build you use; this repository change has not been runtime-tested on every platform.

## Known limitations

- This is a UI workaround, not native Zen PWA support.
- Firefox Taskbar Tabs support differs by platform and Zen build. macOS support is not provided by Firefox's current Taskbar Tabs implementation.
- Zen may change its internal element IDs or layout in future updates.
- Other CSS or JavaScript mods can conflict with these selectors or browser-chrome hooks.
- The headerbar relies on Firefox's browser-chrome window methods and XUL elements, which are internal browser interfaces and may change.
- The context-menu action opens the current page URL, not a separately clicked link's destination.
- The JavaScript features require Sine to be permitted to load unofficial JavaScript mods.
- The Uninstall item's short app name is a heuristic — the first segment of the initial page title (custom names are used as-is). Reversed titles such as `Page | Site` therefore show the page segment.

## Technical notes

The stylesheet is scoped to `:root[taskbartab]` and styles the custom `#zen-pwa-headerbar`. The script inserts that headerbar immediately before `#appcontent` on older layouts, or before `#zen-appcontent-navbar-wrapper` inside `#zen-appcontent-wrapper` on current Zen Taskbar Tab layouts. It creates the title/favicon area, theme-aware native-window action buttons with state-sensitive vector icons, and the Tools button/popup; updates the title and favicon on page changes; and removes its listeners and injected UI when the window unloads or the Taskbar Tab attribute is removed.

The Tools popup is a XUL `menupopup` whose items are refreshed on every showing (`updateToolsMenu`): host and shortcut hints (`acceltext`), the dynamic Uninstall label (`shortAppName()` reduces the initial title to its first non-empty segment, while custom names pass through unchanged), and disabled states. The manifest check evaluates `name`/`short_name`, `start_url`, `icons`, and `display`, and reports through the item's label and tooltip.

The same script adds one item to the Taskbar Tab page context menu and intercepts external or new-context HTTP(S) link clicks in the Taskbar Tab document. It waits for delayed browser startup and for the context-menu popup to exist, and removes its menu item and observers during cleanup.

Disabling **Zen PWA** in Sine disables both the stylesheet and the headerbar/context-menu script.

## License

MIT. See [LICENSE](LICENSE).
