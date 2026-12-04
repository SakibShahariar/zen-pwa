# Zen PWA

A small, CSS-only Sine mod that cleans up Firefox Taskbar Tab (web app) windows in Zen Browser.

It removes the empty Zen tab/sidebar chrome from standalone web-app windows while preserving Zen's native Compact Mode behavior. The native navigation bar remains responsible for its hover reveal; Zen PWA adds a subtle translucent, blurred toolbar surface when that bar is visible.

> **Status: Early testing.** The narrow-window fallback has been confirmed by a user, but the visual treatment has not yet been verified across Zen versions, operating systems, themes, or window layouts.

## What it changes

- Hides the unused `#navigator-toolbox` area in Taskbar Tab windows.
- Hides the associated `#zen-sidebar-splitter`.
- Keeps `#nav-bar` and `#zen-appcontent-navbar-wrapper` in place so Zen's native Compact Mode behavior remains available at normal widths.
- Adds a subtle translucent toolbar surface with backdrop blur where supported. Browsers without backdrop-filter support fall back to the normal toolbar background.
- Does not replace Zen's native toolbar reveal animation, navigation controls, URL bar, or window controls.
- At viewport widths of 600px or less, hides `#nav-bar-customization-target` and the overflow button to reduce the toolbar's contribution to the minimum window width. The navigation controls (including the URL bar) are unavailable at that narrow size; native title-bar controls are not targeted.
- Does not force title-bar or window-control buttons to remain visible. Their normal native hover behavior is preserved.
- Does not affect ordinary Zen browser windows.

The CSS uses Firefox's `taskbartab` document attribute, so it applies to Taskbar Tab windows without hard-coding an individual app UUID.

## Requirements

- Zen Browser with Sine installed.
- Firefox Web Apps / Taskbar Tabs support available in your Zen build.
- The preference `browser.taskbarTabs.enabled` set to `true`.

Zen may disable this Firefox preference by default. If the feature is unavailable, open `about:config`, find `browser.taskbarTabs.enabled`, set it to `true`, and restart Zen. Availability and the way web apps are launched depend on the Zen build and operating system.

This mod styles existing Taskbar Tab windows; it does **not** add a separate PWA installer or implement web-app manifest support itself.

## Install with Sine

1. Install [Sine](https://github.com/CosmoCreeper/Sine) in Zen Browser.
2. Open Zen Settings → Sine Mods.
3. Use the option to add a mod from a GitHub repository.
4. Enter `SakibShahariar/zen-pwa`.
5. Install or enable the mod, then restart Zen if Sine requests it.
6. Enable Firefox Taskbar Tabs as described under [Requirements](#requirements), if they are not already enabled.

This mod contains CSS only. You do not need to enable JavaScript from unofficial sources for it.

## How to test

Please test with at least one Taskbar Tab window and an ordinary Zen window open.

- [ ] The Taskbar Tab window has no empty Zen tab/sidebar area.
- [ ] Moving the pointer to the top edge reveals the URL bar using Zen's normal Compact Mode animation.
- [ ] Moving the pointer away hides the URL bar again.
- [ ] The revealed toolbar has a subtle translucent/blurred surface on supported systems, without making its controls hard to read.
- [ ] Native window controls remain usable and retain their normal hover behavior, including when the window is narrower than 600px.
- [ ] At widths of 600px or less, the navigation toolbar controls disappear; above that width, they return.
- [ ] Ordinary Zen windows are unchanged.
- [ ] Check both left- and right-sided Zen layouts if available.
- [ ] Check light and dark browser themes.

If something is wrong, report your Zen version, operating system, window layout, whether Compact Mode is enabled, and a screenshot.

## Known limitations

- This is a UI workaround, not native Zen PWA support.
- Firefox Taskbar Tabs support differs by platform and Zen build. macOS support is not provided by Firefox's current Taskbar Tabs implementation.
- Zen may change its internal element IDs or layout in future updates.
- Other CSS mods can conflict with these selectors.
- The translucent toolbar treatment depends on browser support for `backdrop-filter` and `color-mix()`; a normal toolbar background remains as the fallback.

## Technical notes

The stylesheet is scoped to `:root[taskbartab]`, an attribute Firefox sets on Taskbar Tab windows. It keeps the navigation bar and its wrapper in place, and styles only the native `#nav-bar` surface; it does not take over Compact Mode's visibility or animation behavior. At widths of 600px or less, it hides the navigation bar's customization target. This narrow-window fallback trades access to the URL bar and toolbar buttons for more room. The breakpoint is a CSS viewport-width threshold, not a guarantee that Firefox's native minimum window size can be bypassed.

## License

MIT. See [LICENSE](LICENSE).
