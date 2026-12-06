# Zen PWA

A Sine mod that gives Zen Browser's Taskbar Tab windows a compact, app-style headerbar and adds a context-menu action to open the current page in a regular Zen window.

## Features

### Custom app headerbar

- Adds a dedicated headerbar above the website content in Taskbar Tab windows.
- Shows the current website's favicon as a monochrome, Zen-accent-colored logo silhouette, alongside the page title.
- Uses a Zen-style accent-colored fallback symbol only when a website has no favicon.
- Provides minimize, maximize/restore, and close controls.
- Adds a Helium-inspired Tools menu with an app identity header, comfortable row heights, consistent icon alignment, and grouped Back, Forward, Stop/Reload, Copy URL, Open in New Zen Window, Site Permissions, Downloads, PWA check, uninstall, and settings actions.
- Changes Reload to Stop while the current page is loading, then restores Reload when loading finishes.
- Shows a subtle animated loading indicator along the bottom edge of the headerbar.
- Shows a brief success or error toast after attempting to copy the current URL.
- Disables Back and Forward menu actions when the current page has no corresponding history entry.
- Disables Copy URL and Open in New Zen Window on non-HTTP(S) pages, where those actions are unavailable.
- Adds app-window keyboard shortcuts: Alt+Left/Right for history, Ctrl+R or F5 to reload, Ctrl+Shift+R for a cache-bypassing reload, Esc to stop a load, and Ctrl+L to copy the current URL.
- Opens Zen’s native site-permissions panel directly from the Taskbar Tab headerbar, without opening the website in a separate regular Zen window. Uses the current Taskbar Tab browser so permission changes apply to the app’s actual site session.
- Opens the built-in `about:downloads` manager in a regular Zen window; downloads continue to use Zen/Firefox’s normal download pipeline.
- Adds a Linux-only Uninstall Web App action that removes the matching Taskbar Tab `.desktop` launcher by parsing its quoted `Exec` arguments (including `XDG_DATA_HOME` locations) and closes the app window. It deliberately preserves the browser profile, website data, and downloaded files.
- Adds a clickable **Check PWA Manifest** action that checks the current page’s linked Web App Manifest and reports whether common PWA metadata is present. This is informational and does not claim that a site is installable.
- Makes the empty headerbar area draggable.
- Uses Zen's native theme text and toolbar-surface colors, with the active Zen accent color for window-control hover, pressed, and keyboard-focus states.
- Adds comfortable spacing between the window edge and the favicon/title.
- Uses vector window-control icons with circular hover targets inspired by GNOME/Adwaita.
- Keeps the headerbar compact and truncates long titles in narrow windows.
- Hides the normal Zen browser toolbar and unused sidebar chrome only in Taskbar Tab windows.
- Does not affect ordinary Zen browser windows.

When a favicon exists, the script uses the favicon image as a CSS alpha mask and paints its visible silhouette with Zen's primary accent color. This preserves the shape of transparent favicons (including monochrome SVG logos such as GitHub's Octocat) while removing their original colors. Favicons with opaque backgrounds may produce a filled square or tile; a transparent favicon is needed for a clean logo-only silhouette. When no favicon exists, the script displays a CSS-masked symbolic window icon colored with Zen's primary accent. The headerbar is created by the mod's userChrome script. Its window buttons call the browser window's minimize, maximize/restore, and close methods; they are not website controls. Their icon masks receive Zen's active accent color directly through `--zen-primary-color` (falling back to the system `AccentColor`), avoiding inherited `currentColor` differences on XUL image elements. The icons therefore remain visibly accent-colored at rest, while hover, pressed, and keyboard-focus states use the same accent for their backgrounds and outlines without tinting the entire headerbar. The headerbar background and separator use Zen's browser-surface and border tokens. The controls use a GNOME/Adwaita-inspired visual style; they cannot read GNOME's custom `button-layout` GSettings value from the userChrome script, so their order remains minimize, maximize, close.

### Custom app name and icon

- Open Tools → Settings to customize each Taskbar Tab app's name and icon, or reset its customization.
- Choose a local image file as the app icon; the website favicon remains the default when no custom icon is set.
- Save customizations in the browser profile so they persist across restarts.
- Identify apps by their initial HTTP(S) launch URL (origin and path), allowing different app paths on one site to keep separate identities.
- Reset the custom name and icon to return to the website defaults.

### External link handling

- Keeps ordinary same-origin links inside the Taskbar Tab app.
- Opens links to a different HTTP(S) origin in a regular Zen window, reusing an existing regular window when available.
- Routes links explicitly targeting a new browsing context (for example, `target="_blank"`) to a regular Zen window, even when they point to the same origin.
- Leaves downloads and non-HTTP(S) protocols to the browser's normal handling.

### Open in New Zen Window

- Adds **Open in New Zen Window** to Taskbar Tab page context menus.
- Opens the current HTTP or HTTPS page in a regular Zen window, in a new tab.
- Reuses an already-open regular Zen window when one exists.
- Creates a regular Zen window first when the Taskbar Tab is the only browser window.
- The action remains visible but is disabled for pages that are not HTTP or HTTPS.
- Ordinary Zen windows do not receive the custom menu item.

The PWA manifest check is not a full installability test: browser-specific installability criteria, service-worker scope/registration, and platform support are not certified. The native Site Permissions shortcut may fall back to Firefox Page Info if the Zen identity panel API is unavailable. The JavaScript features are part of the same mod. Disabling **Zen PWA** disables both the stylesheet and the headerbar/context-menu script.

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

### Headerbar

- [ ] A headerbar appears above the website content in the Taskbar Tab window.
- [ ] Default page title and favicon appear when no customization exists.
- [ ] Open Tools → Settings and verify the submenu and each action have distinct symbolic icons.
- [ ] Set a custom app name and verify it persists after navigation and restart.
- [ ] Choose a custom icon and verify it replaces the favicon after restart.
- [ ] Reset customization and verify the website defaults return.
- [ ] The empty headerbar area can be used to drag the window.
- [ ] Minimize works.
- [ ] Maximize and restore both work.
- [ ] Close works.
- [ ] Long titles truncate instead of pushing the controls out of view.
- [ ] The headerbar remains usable at narrow window widths.
- [ ] The Tools menu changes Reload to Stop while a page is loading; Stop cancels the load.
- [ ] The headerbar shows a loading indicator during navigation and removes it when loading finishes.
- [ ] Ctrl+L copies the current URL and shows the existing copy confirmation.
- [ ] Alt+Left/Right navigate backward/forward.
- [ ] Ctrl+R and F5 reload; Ctrl+Shift+R bypasses the cache; Esc stops an active load.
- [ ] Site Permissions opens the current site in a regular Zen window and opens its native identity/site panel.
- [ ] Downloads opens `about:downloads` in a regular Zen window; downloads behave normally.
- [ ] On Linux, Uninstall Web App removes only the matching desktop launcher after confirmation, then closes the Taskbar Tab window; website data remains.
- [ ] The PWA status distinguishes no manifest, a readable manifest with common metadata, incomplete metadata, and an unreadable manifest.
- [ ] Ordinary Zen windows are unchanged.

### Context-menu action

- [ ] Right-clicking a normal web page in a Taskbar Tab shows **Open in New Zen Window**.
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

## Technical notes

The stylesheet is scoped to `:root[taskbartab]`. It styles the custom `#zen-pwa-headerbar`. The script inserts that headerbar immediately before `#appcontent` on older layouts, or before `#zen-appcontent-navbar-wrapper` inside `#zen-appcontent-wrapper` on current Zen Taskbar Tab layouts. It creates the title/favicon area and theme-aware native-window action buttons with state-sensitive vector icons, updates the title and favicon on page changes, and removes its listeners and injected UI when the window unloads or the Taskbar Tab attribute is removed.

The same script adds one item to the Taskbar Tab page context menu and intercepts external/new-context HTTP(S) link clicks in the Taskbar Tab document. It waits for delayed browser startup and for the context-menu popup to exist, and removes its menu item and observers during cleanup.

## License

MIT. See [LICENSE](LICENSE).
