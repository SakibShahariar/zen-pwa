# Zen PWA

A [Sine](https://github.com/CosmoCreeper/Sine) mod that turns Zen Browser's Taskbar Tab windows into compact, app-style web app windows: a custom headerbar instead of browser chrome, a Helium-inspired Tools menu, keyboard shortcuts, custom app names/icons, and smarter external-link handling. Ordinary Zen windows are unchanged.

## Features

**Headerbar** — Slim 40px bar with the favicon as an accent-colored silhouette (transparent favicons render cleanest; opaque ones may show as tiles; accent fallback symbol when there is no favicon), an accent-colored title that truncates, a draggable empty area, GNOME-style minimize/maximize/close buttons, and a loading indicator along its bottom edge. The normal toolbar and sidebar chrome are hidden only in Taskbar Tab windows.

**Tools menu** — Compact popup with accent icons and hover washes over neutral labels and separators: App info (site host right-aligned), a Back/Forward/Reload row (Reload becomes Stop while loading), Copy URL, Open in Zen Window, Site Permissions… (native panel in this window), Downloads (`about:downloads` in a regular window), Check Manifest, Uninstall {app}…, and a Settings submenu (App Name…, App Icon…, Reset App). Unavailable actions stay visible, dimmed.

- Check Manifest reports `Manifest: detected`, `Manifest: incomplete` (tooltip names the missing fields), `Manifest: not found`, `Manifest: not a web page`, or `Manifest: unreadable`. Informational only — not an installability test.
- Uninstall {app}… (Linux only) uses the custom name if set, otherwise the first segment of the initial page title (e.g. `kisskh | Asian TV` → “Uninstall kisskh…”). It removes only the matching `.desktop` launcher, preserves profile/site data/downloads, and closes the window.

**Shortcuts** (Taskbar Tab windows only): `Ctrl`/`⌘`+`L` copy URL · `Alt`+`←`/`→` back/forward · `Ctrl`/`⌘`+`R` or `F5` reload · `Ctrl`/`⌘`+`Shift`+`R` hard reload · `Esc` stop loading.

**Customization & links**

- Tools → Settings sets a per-app custom name/icon, saved in the profile (keyed by the initial launch URL's origin + path); Reset App restores web defaults.
- Same-origin links stay in-app; external HTTP(S) links and `target="_blank"` links open in a regular Zen window (reusing one if open); downloads and non-HTTP(S) protocols keep normal browser handling.
- Page context menus get **Open in Zen Window** for the current page (disabled on non-HTTP(S) pages; never shown in ordinary windows).

## Requirements

- Zen Browser with Sine installed, and Taskbar Tabs available in your Zen build.
- `browser.taskbarTabs.enabled = true` (via `about:config`; restart Zen after changing — it may be off by default).
- Sine: **Enable installing JS from unofficial sources**.

## Install with Sine

1. Zen Settings → Sine Mods → add repository `SakibShahariar/zen-pwa` → install **Zen PWA**.
2. Enable unofficial JS in Sine, restart Zen if prompted, and enable Taskbar Tabs as above if needed.

## Testing

With one Taskbar Tab and one ordinary Zen window open:

- [ ] Headerbar shows title/favicon, drags, and min/max/close work; loading indicator appears during navigation.
- [ ] Tools menu: Reload ↔ Stop while loading, disabled states, Copy URL toast, Site Permissions panel in-window.
- [ ] Check Manifest labels and the incomplete tooltip's missing-field list are correct.
- [ ] Uninstall {app}… shows the short app name and the confirmation dialog uses the same name.
- [ ] Shortcuts above work; `Esc` only stops active loads.
- [ ] Custom name/icon persist after restart; Reset App restores defaults.
- [ ] Context-menu action and external/`_blank` links behave as described; ordinary windows are unchanged.

Something wrong? Report your Zen version, Sine version, OS, window layout, and a screenshot.

## Known limitations

- A UI workaround, not native PWA support. Firefox Taskbar Tabs are unavailable on macOS, and support varies by Zen build and OS.
- Depends on Zen internals (element IDs, XUL, window methods) that may change; other mods using the same hooks may conflict.
- The Uninstall short name is a heuristic: reversed titles like `Page | Site` show the page segment.
- The context-menu action opens the current page URL, not a clicked link's destination.

## Technical notes

Scoped to `:root[taskbartab]`. The script inserts `#zen-pwa-headerbar` before `#appcontent` on older layouts or before `#zen-appcontent-navbar-wrapper` on current ones, refreshes Tools labels and states whenever the popup shows, and removes its UI and listeners on unload. Disabling the mod in Sine disables both the stylesheet and the script.

## License

MIT. See [LICENSE](LICENSE).
