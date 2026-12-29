# Zen PWA

A [Sine](https://github.com/CosmoCreeper/Sine) mod that turns Zen Browser's Taskbar Tab windows into compact, app-style web app windows — a custom headerbar instead of browser chrome, plus a compact Tools menu. Ordinary Zen windows are unchanged.

> **Install via Sine:** add `SakibShahariar/zen-pwa`, enable unofficial JS, and restart Zen.

## Latest release

**0.13.7** — Tools-menu hover now uses a solid primary background with matching on-primary contrast for text, left-side icons, and the Settings submenu arrow.

## Features

- Custom 40px headerbar with window controls — draggable, loading indicator, browser toolbar hidden (Taskbar Tab windows only)
- Compact Tools menu with app identity, current site host, connection status, copyable site origin, navigation row, Copy URL, permissions, downloads, manifest check, uninstall, and Settings
- Keyboard shortcuts: `Ctrl`+`L` copy URL, `Alt`+arrows for history, reload/`F5`, `Ctrl`+`Shift`+`R` hard reload, `Esc` to stop
- Custom app name and icon per app, saved in your profile
- External, `target="_blank"`, and modified (Ctrl/Meta/Shift/Alt/middle) links open in a regular Zen window; plain same-origin links stay in-app
- **Open in Zen Window** from the page context menu
- Plain-language manifest check (`Manifest: detected`, `incomplete`, `not found`, …)
- Linux uninstall labeled with the short app name (“Uninstall kisskh…”)
- Theme-aware accent styling throughout

## Requirements

- Zen Browser with Sine installed, and Taskbar Tabs available in your Zen build.
- `browser.taskbarTabs.enabled = true` — Zen may ship it off by default; set it via `about:config` and restart Zen.
- Sine: **Enable installing JS from unofficial sources**.

## Install with Sine

1. Zen Settings → Sine Mods → add repository `SakibShahariar/zen-pwa` → install **Zen PWA**.
2. Enable unofficial JS in Sine and restart Zen if prompted.

## Compatibility

| Environment | Zen | Sine | Status |
|---|---|---|---|
| Linux (GNOME) | 1.25.1b | 2.3.4.1c | Tested 2026-12-07 |
| macOS | — | — | Not supported (Firefox Taskbar Tabs) |
| Windows | — | — | Untested |

Uninstall works on Linux only; the item is disabled on other platforms.

## Testing

The full contributor checklist lives in [TESTING.md](TESTING.md). Something wrong? Report your Zen version, Sine version, OS, window layout, and a screenshot.

## Known limitations

- A UI workaround, not native PWA support; availability varies by Zen build and OS.
- Depends on Zen internals (element IDs, XUL, window methods) that may change; other mods using the same hooks may conflict.
- The Uninstall short name is a heuristic — the first segment of the initial page title (custom names are used as-is), so reversed titles like `Page | Site` show the page segment.
- The context-menu action opens the current page URL, not a clicked link's destination.

## Technical notes

- **Insertion & cleanup:** scoped to `:root[taskbartab]`; the headerbar goes before `#appcontent` on older layouts or before `#zen-appcontent-navbar-wrapper` on current ones. UI and listeners are removed on unload or when the `taskbartab` attribute is removed; disabling the mod in Sine disables stylesheet and script together.
- **Accent painting:** favicon and window-control icons are CSS alpha masks painted with `--zen-primary-color` (fallback: system `AccentColor`). Transparent favicons render as clean silhouettes, opaque ones may show as tiles, and a symbolic fallback appears with no favicon. Hover, pressed, and focus states reuse the accent without tinting the whole headerbar.
- **Label refresh:** `updateToolsMenu()` runs whenever the popup shows, refreshing host/shortcut hints, disabled states, and the Uninstall label. `shortAppName()` reduces the initial title to its first non-empty segment; custom names pass through unchanged.
- **Manifest check:** evaluates `name`/`short_name`, `start_url`, `icons`, and `display`; results and missing fields are shown in the item label and tooltip.
- **Input:** shortcut handling accepts `Cmd` like `Ctrl` in code (macOS itself is unsupported — see Compatibility).

## Recent changes

Latest release: **0.13.5**. See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).
