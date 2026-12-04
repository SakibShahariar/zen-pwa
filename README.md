# Zen PWA

A Sine mod that cleans up Firefox Taskbar Tab (web app) windows in Zen Browser and adds a small app-specific convenience action.

It removes the empty Zen tab/sidebar chrome from standalone web-app windows while preserving Zen's native Compact Mode behavior. The native navigation bar remains responsible for its hover reveal; Zen PWA adds a subtle translucent, blurred toolbar surface when that bar is visible.

## Features

### Taskbar Tab cleanup

- Hides the unused `#navigator-toolbox` area in Taskbar Tab windows.
- Hides the associated `#zen-sidebar-splitter`.
- Keeps `#nav-bar` and `#zen-appcontent-navbar-wrapper` in place so Zen's native Compact Mode behavior remains available at normal widths.
- Adds a subtle translucent toolbar surface with backdrop blur where supported. Browsers without `backdrop-filter` support fall back to the normal toolbar background.
- At viewport widths of 600px or less, hides `#nav-bar-customization-target` and the overflow button to reduce the toolbar's contribution to the minimum window width. The navigation controls (including the URL bar) are unavailable at that narrow size; native title-bar controls are not targeted.
- Does not force title-bar or window-control buttons to remain visible. Their normal native hover behavior is preserved.
- Does not affect ordinary Zen browser windows.

### Open in a regular Zen window

Right-click inside a Taskbar Tab web app and choose **Open in New Zen Window**.

- Opens the current HTTP or HTTPS page in a regular Zen window, in a new tab.
- Reuses an already-open regular Zen window when one exists.
- Creates a regular Zen window first when the Taskbar Tab is the only browser window.
- The action is hidden for pages that are not HTTP or HTTPS.
- The script is scoped to Taskbar Tab windows; it does not add the menu item to ordinary Zen windows.

The CSS uses Firefox's `taskbartab` document attribute, so it applies to Taskbar Tab windows without hard-coding an individual app UUID. The JavaScript checks the same attribute before installing its context-menu action.

## Requirements

- Zen Browser with Sine installed.
- Firefox Web Apps / Taskbar Tabs support available in your Zen build.
- The preference `browser.taskbarTabs.enabled` set to `true`.
- **Enable installing JS from unofficial sources** in Sine's settings to use the context-menu action.

Zen may disable the Taskbar Tabs preference by default. If the feature is unavailable, open `about:config`, find `browser.taskbarTabs.enabled`, set it to `true`, and restart Zen. Availability and the way web apps are launched depend on the Zen build and operating system.

If JavaScript from unofficial sources is disabled, the stylesheet can still load, but the **Open in New Zen Window** action will not be available.

## Install with Sine

1. Install [Sine](https://github.com/CosmoCreeper/Sine) in Zen Browser.
2. Open Zen Settings → Sine Mods.
3. In Sine's settings, enable **Enable installing JS from unofficial sources**.
4. Use the option to add a mod from a GitHub repository.
5. Enter `SakibShahariar/zen-pwa`.
6. Install or enable the mod, then fully restart Zen if Sine requests it.
7. Enable Firefox Taskbar Tabs as described under [Requirements](#requirements), if they are not already enabled.

## How to test

Please test with at least one Taskbar Tab window and an ordinary Zen window open.

- [ ] The Taskbar Tab window has no empty Zen tab/sidebar area.
- [ ] Moving the pointer to the top edge reveals the URL bar using Zen's normal Compact Mode animation.
- [ ] Moving the pointer away hides the URL bar again.
- [ ] The revealed toolbar has a subtle translucent/blurred surface on supported systems, without making its controls hard to read.
- [ ] Native window controls remain usable and retain their normal hover behavior, including when the window is narrower than 600px.
- [ ] At widths of 600px or less, the navigation toolbar controls disappear; above that width, they return.
- [ ] Right-clicking a normal web page in a Taskbar Tab shows **Open in New Zen Window**.
- [ ] Choosing the action opens the same page in an existing regular Zen window.
- [ ] With no regular Zen window open, choosing the action creates one and opens the page there.
- [ ] The action is hidden on non-HTTP(S) pages.
- [ ] Ordinary Zen windows are unchanged and do not receive the custom menu item.
- [ ] Check both left- and right-sided Zen layouts if available.
- [ ] Check light and dark browser themes.

If something is wrong, report your Zen version, Sine version, operating system, window layout, whether Compact Mode is enabled, and a screenshot.

## Known limitations

- This is a UI workaround, not native Zen PWA support.
- Firefox Taskbar Tabs support differs by platform and Zen build. macOS support is not provided by Firefox's current Taskbar Tabs implementation.
- Zen may change its internal element IDs or layout in future updates.
- Other CSS or JavaScript mods can conflict with these selectors or context-menu hooks.
- The translucent toolbar treatment depends on browser support for `backdrop-filter` and `color-mix()`; a normal toolbar background remains as the fallback.
- The JavaScript action is available only when Sine is permitted to load unofficial JavaScript mods.

## Technical notes

The stylesheet is scoped to `:root[taskbartab]`, an attribute Firefox sets on Taskbar Tab windows. It keeps the navigation bar and its wrapper in place, and styles only the native `#nav-bar` surface; it does not take over Compact Mode's visibility or animation behavior. At widths of 600px or less, it hides the navigation bar's customization target. This narrow-window fallback trades access to the URL bar and toolbar buttons for more room.

The Sine script is registered through the `scripts` section in `theme.json` and targets the browser chrome document. It waits for delayed browser startup, checks the Taskbar Tab attribute, and adds one item to the page context menu. It removes its menu item and observers when the window unloads. It only opens HTTP and HTTPS URLs and uses Zen's trusted-link-opening path.

## License

MIT. See [LICENSE](LICENSE).
