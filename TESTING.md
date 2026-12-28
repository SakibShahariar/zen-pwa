# Testing Zen PWA

Manual checklist for Taskbar Tab windows. Test with at least one Taskbar Tab window and one ordinary Zen window open.

## Headerbar and Tools menu

- [ ] A headerbar appears above the website content in the Taskbar Tab window.
- [ ] Default page title and favicon appear when no customization exists.
- [ ] The empty headerbar area can be used to drag the window.
- [ ] Minimize, maximize/restore, and close all work.
- [ ] Long titles truncate instead of pushing the controls out of view, and the headerbar remains usable at narrow window widths.
- [ ] The Tools menu opens compactly, with accent icons and hover washes, neutral labels/separators, and the site host right-aligned on the App info row.
- [ ] The identity row shows the saved app name or initial page title, plus the current site host.
- [ ] The connection row says “HTTPS connection” for HTTPS, “Not secure · HTTP” for HTTP, and makes no connection claim for internal pages.
- [ ] Copy Site Address copies only the current origin (scheme and host); Copy URL still copies the full page URL.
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

## Context-menu action and links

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

If something is wrong, report your Zen version, Sine version, operating system, window layout, and a screenshot.
