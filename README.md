# Zen PWA

A single Sine mod that cleans up Firefox Taskbar Tab (web app) windows in Zen Browser and adds a context-menu action to open the current page in a regular Zen window.

It removes the empty Zen tab/sidebar chrome from standalone web-app windows while leaving Zen's native Compact Mode toolbar completely untouched. When Compact Mode is enabled, the URL bar and navigation controls appear on top-edge hover and hide again when the pointer leaves.

## Features

### Taskbar Tab cleanup

- Hides the unused `#navigator-toolbox` area in Taskbar Tab windows.
- Hides the associated `#zen-sidebar-splitter`.
- Does not hide or restyle `#nav-bar` or `#zen-appcontent-navbar-wrapper`; Zen retains full control of toolbar visibility, positioning, and Compact Mode's native hover animation.
- Keeps the navigation controls available at narrow window widths rather than hiding the URL bar below an arbitrary breakpoint.
- Does not target native title-bar or window-control buttons.
- Does not force title-bar or window-control buttons to remain visible. Their normal native hover behavior is preserved.
- Does not affect ordinary Zen browser windows.

### Open in New Zen Window

- Adds **Open in New Zen Window** to Taskbar Tab page context menus.
- Opens the current HTTP or HTTPS page in a regular Zen window, in a new tab.
- Reuses an already-open regular Zen window when one exists.
- Creates a regular Zen window first when the Taskbar Tab is the only browser window.
- The action remains visible but is disabled for pages that are not HTTP or HTTPS.
- Ordinary Zen windows do not receive the custom menu item.
- The script waits for the page context-menu popup to exist if Zen creates it after browser startup.

The JavaScript action is part of the same mod and runs whenever **Zen PWA** is enabled. Disabling the mod disables both the stylesheet and the action.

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
4. Enable **Enable installing JS from unofficial sources** in Sine so the context-menu action can load.
5. Fully restart Zen if Sine requests it.
6. Enable Firefox Taskbar Tabs as described under [Requirements](#requirements), if they are not already enabled.

There is one repository and one Sine mod to install. The stylesheet and JavaScript action are both registered by the root manifest.

## How to test

Please test with at least one Taskbar Tab window and an ordinary Zen window open.

### Styling

- [ ] The Taskbar Tab window has no empty Zen tab/sidebar area.
- [ ] Moving the pointer to the top edge reveals the URL bar using Zen's normal Compact Mode animation.
- [ ] Moving the pointer away hides the URL bar again.
- [ ] The revealed toolbar uses Zen's native appearance and remains readable.
- [ ] The URL bar and navigation controls remain available on hover at narrow and wide window widths.
- [ ] Native window controls remain usable and retain their normal hover behavior.
- [ ] Ordinary Zen windows and their context menus look unchanged.

### Context-menu action

- [ ] Right-clicking a normal web page in a Taskbar Tab shows **Open in New Zen Window**.
- [ ] Choosing the action opens the same page in an existing regular Zen window.
- [ ] With no regular Zen window open, choosing the action creates one and opens the page there.
- [ ] The action is disabled on non-HTTP(S) pages.
- [ ] Ordinary Zen windows do not receive the custom menu item.
- [ ] Multiple Taskbar Tab windows each get one menu item, without duplicates.
- [ ] Closing a Taskbar Tab window does not leave the action in an ordinary Zen window.
- [ ] Check both left- and right-sided Zen layouts if available.
- [ ] Check light and dark browser themes.

If something is wrong, report your Zen version, Sine version, operating system, window layout, whether Compact Mode is enabled, and a screenshot.

## Known limitations

- This is a UI workaround, not native Zen PWA support.
- Firefox Taskbar Tabs support differs by platform and Zen build. macOS support is not provided by Firefox's current Taskbar Tabs implementation.
- Zen may change its internal element IDs or layout in future updates.
- Other CSS or JavaScript mods can conflict with these selectors or context-menu hooks.
- The translucent toolbar treatment depends on browser support for `backdrop-filter` and `color-mix()`; a normal toolbar background remains as the fallback.
- The JavaScript action requires Sine to be permitted to load unofficial JavaScript mods.
- The context-menu action opens the current page URL, not a separately clicked link's destination.

## Technical notes

The stylesheet is scoped to `:root[taskbartab]`. It hides only `#navigator-toolbox` and `#zen-sidebar-splitter`. It deliberately leaves `#nav-bar` and `#zen-appcontent-navbar-wrapper` untouched so Zen's native Compact Mode implementation controls the toolbar's hover reveal and animation at every window width.

The userChrome script targets the browser chrome document, checks for the Taskbar Tab attribute, waits for delayed browser startup, and watches for the page context-menu popup if it is created later. It adds one item to the page context menu and removes its menu item and observers when the window unloads. The action is enabled only for HTTP and HTTPS URLs and uses Zen's trusted-link-opening path.

## License

MIT. See [LICENSE](LICENSE).
