# Changelog

## 0.13.14 — 2026-12-29

- Use the solid Zen primary color for Tools-menu hover, keyboard-active, and pressed rows, with the on-primary foreground applied to labels and masked icons.


## 0.13.13 — 2026-12-29

- Restore the original Tools-menu hover treatment from the first contrast fix: a 22% primary-accent tint with the normal arrow-panel foreground. Remove the later solid-primary/on-primary overrides.


## 0.13.12 — 2026-12-29

- Make the Settings submenu arrow use an explicit foreground-colored mask instead of relying on Gecko SVG context-fill propagation.

## 0.13.11 — 2026-12-29

- Fix native Tools-menu hover states by matching Gecko's `_moz-menuactive` attribute and recoloring the actual `menu::after` submenu arrow instead of a nonexistent `.menu-right` node.

## 0.13.10 — 2026-12-29

- Fix Tools-menu hover foregrounds by using Zen's actual `--zen-colors-primary-foreground` token for labels, left icons, and the submenu arrow.

## 0.13.9 — 2026-12-29

- Refresh Sine update metadata after confirming the updater gates updates on a strictly newer `updatedAt` timestamp; no runtime code changes.

## 0.13.8 — 2026-12-29

- Repair the Tools-menu hover selector block and isolate icon recoloring so only masked glyphs change color; no icon styling is applied behind labels.

## 0.13.7 — 2026-12-29

- Recolor the Tools menu's left-side masked icons to the on-primary foreground during pointer hover and keyboard selection, matching the row text and submenu arrow.

## 0.13.6 — 2026-12-29

- Use a solid primary-color hover background in the Tools menu and a matching on-primary foreground for labels, shortcuts, and the Settings submenu arrow.

## 0.13.5 — 2026-12-29

- Fix the Settings submenu arrow retaining Zen's on-primary hover tint by painting the masked indicator with the toolbar foreground instead of the active arrow-panel color.

## 0.13.4 — 2026-12-29

- Replace the image-backed submenu indicator on hover/keyboard selection with a theme-foreground mask, preventing it from retaining Zen's primary/on-primary tint.


## 0.13.3 — 2026-12-29

- Tint the image-backed Settings submenu arrow with the same readable foreground used by the Tools menu hover and keyboard-active states.

## 0.13.2 — 2026-12-29

- Fix poor hover contrast in the three-dot Tools menu by strengthening the accent-tinted row background and explicitly applying the readable active foreground to XUL label, shortcut, and submenu-arrow nodes. Styling remains scoped to the Taskbar Tab Tools popup.

## 0.13.1 — 2026-12-29

- Route modified clicks (Ctrl/Meta/Shift/Alt/middle via `click` or `auxclick`) on same-origin links to a regular Zen window; a click is no longer swallowed when no regular window can be created.
- Ignore stale Web App Manifest results after navigation or document replacement, on both success and error paths.
- Normalize `XDG_DATA_HOME`: empty, whitespace, relative, and tilde values fall back to `~/.local/share`; a valid custom path no longer requires the `Home` directory service.
- Make Linux launcher removal resilient: unreadable or malformed `.desktop` files no longer abort discovery, candidates are deduplicated and revalidated before deletion, deletion failures are isolated and named in the report, and the window only closes after complete removal while still a Taskbar Tab window.
- Bound new regular-window startup observers with target-close handling and a timeout, and contain observer/open failures so they cannot leak or break teardown.
- Add an automated mock-harness test suite (`npm test`, Node builtins only) and a test coverage audit (`docs/testing/test-coverage-audit.md`).

## 0.13.0 — 2026-12-29

- Enrich the Tools menu app identity with the current app name and host.
- Show a precise HTTPS/HTTP connection indicator without making broader site-security claims.
- Add Copy Site Address for copying the current origin separately from the full page URL.

## 0.12.19 — 2026-12-29

- Publish the accumulated 0.12.3–0.12.18 improvements through Sine with refreshed update metadata. Includes the redesigned Tools menu, in-app Site Permissions, compact navigation controls, app-aware uninstall labels, and clearer PWA manifest diagnostics. No additional runtime behavior change beyond the already documented 0.12.18 code.

Notable changes to Zen PWA, newest first. Versions follow semantic versioning: minor bumps add features, patch bumps are fixes and polish. The mod is pre-1.0 and still evolving quickly. Early entries were reconstructed from commit history when this file was created on 2026-12-07, so many share that date.

## 0.12.18 — 2026-12-07

- Incomplete-manifest label aligned to `Manifest: incomplete`; its tooltip now names the missing fields.

## 0.12.17 — 2026-12-07

- App-name shortening skips empty title segments; success label aligned to `Manifest: detected`.

## 0.12.16 — 2026-12-07

- Uninstall label uses the first title segment (custom names unchanged); manifest result labels share the `Manifest:` prefix; right-side text mixes accent with text color for contrast; separators neutral again.

## 0.12.15 — 2026-12-07

- Uninstall menu item and confirmation dialog labeled with the app name.

## 0.12.14 — 2026-12-07

- Shorter Tools menu names and manifest status labels.

## 0.12.13 — 2026-12-07

- Accent-heavy Tools popup: accent icons and hover/pressed washes.

## 0.12.12 — 2026-12-07

- Compact Tools rows and icons; site host and shortcut hints right-aligned; App info header icon fixed.

## 0.12.11 — 2026-12-07

- Collapsed navigation button widths fixed.

## 0.12.10 — 2026-12-07

- Navigation controls rebuilt as centered icon buttons with matching icons.

## 0.12.9 — 2026-12-07

- Navigation grouped into a compact horizontal toolbar row.

## 0.12.8 — 2026-12-07

- Navigation as three icon buttons.

## 0.12.7 — 2026-12-07

- Site Permissions opens in the app window.

## 0.12.6 — 2026-12-06

- App menu header and layout fixes, headerbar initialization for internal URLs, Back/Reload fixes, dimmed unavailable actions.

## 0.12.0–0.12.3 — 2026-12-06

- Tools menu restructured with an app identity header; menu layout and timestamp fixes.

## 0.11.0–0.11.1 — 2026-12-06

- Grouped settings with symbolic icons, keyboard shortcuts, native site tools, Linux uninstall, custom app names/icons, external-link routing, loading indicator with Stop.

## 0.5.15–0.5.20 — 2026-12-05–2026-12-06

- Headerbar title/favicon initialization fixes, Tools menu introduction, URL-copy toasts, theme-token polish.

## Earlier 0.5.x

- Initial Taskbar Tab headerbar, window controls, and theme-aware styling releases.
