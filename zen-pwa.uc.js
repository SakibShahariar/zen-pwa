// ==UserScript==
// @name           Zen PWA
// @description    Adds an app-style headerbar and an action to open the current page in a regular Zen window
// @include        main
// ==/UserScript==

(() => {
  "use strict";

  const MENU_ID = "zen-pwa-open-in-browser-window";
  const MENU_LABEL = "Open in Zen Window";
  const HEADERBAR_ID = "zen-pwa-headerbar";
  const STARTUP_TOPIC = "browser-delayed-startup-finished";
  const APP_OVERRIDES_PREF = "userChrome.zenPwa.appOverrides";
  const root = document.documentElement;

  let contextMenu = null;
  let menuItem = null;
  let startupObserver = null;
  let headerbar = null;
  let favicon = null;
  let titleLabel = null;
  let initialAppTitle = null;
  let appIdentity = null;
  let appOverride = null;
  let externalLinkDocument = null;
  let maximizeButton = null;
  let toolsButton = null;
  let toolsPopup = null;
  let backMenuItem = null;
  let forwardMenuItem = null;
  let reloadMenuItem = null;
  let copyURLMenuItem = null;
  let appInfoMenuItem = null;
  let connectionStatusMenuItem = null;
  let copyOriginMenuItem = null;
  let openWindowMenuItem = null;
  let sitePermissionsMenuItem = null;
  let downloadsMenuItem = null;
  let pwaStatusMenuItem = null;
  let appNameMenuItem = null;
  let appIconMenuItem = null;
  let resetAppMenuItem = null;
  let pwaCheckToken = 0;
  let uninstallMenuItem = null;
  let copyToast = null;
  let copyToastTimer = null;
  let headerbarObserver = null;
  let popupObserver = null;
  let rootObserver = null;
  let destroyed = false;

  const tabProgressListener = {
    onStateChange(browser, webProgress, request, stateFlags) {
      const flags = Ci.nsIWebProgressListener;
      if (browser !== gBrowser?.selectedBrowser) return;
      if (!(stateFlags & flags.STATE_IS_NETWORK)) return;
      if (stateFlags & (flags.STATE_START | flags.STATE_STOP)) {
        updateLoadingState();
      }
    },
    onLocationChange(browser) {
      if (browser === gBrowser?.selectedBrowser) {
        installExternalLinkHandler();
      }
    },
  };

  const newWindowObservers = new Set();
  // Bound on how long a pending new-window startup observer may live. The
  // target-close path below cleans up promptly in the common cases; this
  // timeout is the backstop for a startup notification that never arrives.
  const NEW_WINDOW_STARTUP_TIMEOUT_MS = 30000;
  let lastRoutedLinkActivation = null;
  const isTaskbarTab = () => root.hasAttribute("taskbartab");

  function currentWebURL() {
    const uri = gBrowser?.selectedBrowser?.currentURI;
    if (!uri || !["http", "https"].includes(uri.scheme)) return null;
    return uri.spec;
  }

  function currentWebHost() {
    try {
      const uri = gBrowser?.selectedBrowser?.currentURI;
      if (!uri || !["http", "https"].includes(uri.scheme)) return "";
      return uri.host || "";
    } catch {
      // Some internal/initial documents expose an nsIURI whose host getter
      // throws NS_ERROR_FAILURE. The app header can safely omit the host.
      return "";
    }
  }

  function currentWebOrigin() {
    try {
      const spec = gBrowser?.selectedBrowser?.currentURI?.spec;
      if (!spec) return null;
      const url = new URL(spec);
      return ["http:", "https:"].includes(url.protocol) ? url.origin : null;
    } catch { return null; }
  }

  function copySiteOrigin() {
    const origin = currentWebOrigin();
    if (!origin) return;
    try {
      Cc["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Ci.nsIClipboardHelper)
        .copyString(origin);
      showCopyToast("Site address copied");
    } catch (error) {
      console.error("Zen PWA: failed to copy site address", error);
      showCopyToast("Couldn't copy site address", true);
    }
  }

  function updateConnectionStatus() {
    if (!connectionStatusMenuItem) return;
    const uri = gBrowser?.selectedBrowser?.currentURI;
    const scheme = uri?.scheme;
    let label = "Connection status unavailable";
    let tooltip = "The current page does not expose a verifiable HTTP connection state.";
    if (scheme === "https") {
      label = "HTTPS connection";
      tooltip = "This page is loaded over HTTPS. The browser handles certificate validation.";
    } else if (scheme === "http") {
      label = "Not secure · HTTP";
      tooltip = "This page is loaded over unencrypted HTTP.";
    }
    connectionStatusMenuItem.setAttribute("label", label);
    connectionStatusMenuItem.setAttribute("tooltiptext", tooltip);
  }
  function getAppIdentity() {
    if (appIdentity) return appIdentity;
    const spec = gBrowser?.selectedBrowser?.currentURI?.spec;
    if (!spec) return null;
    try {
      const url = new URL(spec);
      if (!["http:", "https:"].includes(url.protocol)) return null;
      url.search = "";
      url.hash = "";
      appIdentity = url.href.replace(/\/$/, "") || url.origin;
      return appIdentity;
    } catch { return null; }
  }

  // First page titles are often "Site | Page" — menus read better with only
  // the first non-empty segment. Custom names set by the user bypass this.
  function shortAppName(name) {
    return (name || "")
      .split(/\s[|–—·:-]\s/)
      .map(segment => segment.trim())
      .find(Boolean) || "";
  }

  function readAppOverrides() {
    try {
      const value = JSON.parse(Services.prefs.getStringPref(APP_OVERRIDES_PREF, "{}"));
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch { return {}; }
  }

  function loadAppOverride() {
    const identity = getAppIdentity();
    if (!identity) return;
    const value = readAppOverrides()[identity];
    appOverride = value && typeof value === "object" ? value : null;
  }

  function saveAppOverride(patch) {
    const identity = getAppIdentity();
    if (!identity) return false;
    const overrides = readAppOverrides();
    const next = { ...(overrides[identity] || {}), ...patch };
    if (!next.name && !next.icon) delete overrides[identity];
    else overrides[identity] = next;
    try {
      Services.prefs.setStringPref(APP_OVERRIDES_PREF, JSON.stringify(overrides));
      appOverride = overrides[identity] || null;
      updateHeaderbarDetails();
      return true;
    } catch (error) {
      console.error("Zen PWA: failed to save app customization", error);
      return false;
    }
  }

  function customizeAppName() {
    if (!getAppIdentity()) return;
    const input = { value: appOverride?.name || initialAppTitle || "" };
    if (!Services.prompt.prompt(window, "Custom App Name", "Choose the name shown in this app window:", input, null, {})) return;
    saveAppOverride({ name: input.value.trim() || null });
  }

  function chooseAppIcon() {
    if (!getAppIdentity()) return;
    const picker = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    picker.init(window, "Choose App Icon", Ci.nsIFilePicker.modeOpen);
    picker.appendFilters(Ci.nsIFilePicker.filterImages);
    picker.open(result => {
      if (result !== Ci.nsIFilePicker.returnOK || !picker.file) return;
      try { saveAppOverride({ icon: Services.io.newFileURI(picker.file).spec }); }
      catch (error) { console.error("Zen PWA: failed to use selected app icon", error); }
    });
  }

  function resetAppCustomization() {
    if (getAppIdentity()) saveAppOverride({ name: null, icon: null });
  }


  function findRegularWindow() {
    const windows = Services.wm.getEnumerator("navigator:browser");
    while (windows.hasMoreElements()) {
      const candidate = windows.getNext();
      if (
        candidate !== window &&
        !candidate.closed &&
        !candidate.document?.documentElement?.hasAttribute("taskbartab") &&
        candidate.gBrowser
      ) {
        return candidate;
      }
    }
    return null;
  }

  // Returns true when routing started (tab opened now, or will open when the
  // new window finishes startup), false when no regular window could be
  // created/opened. Callers that suppress a default action must only do so
  // on true, so a failed route never swallows a click.
  function openURLInRegularWindow(url) {
    if (!isTaskbarTab() || !url || !/^https?:/i.test(url)) return false;

    let target = null;
    try {
      target = findRegularWindow();
    } catch (error) {
      console.error("Zen PWA: failed to find a regular window", error);
      return false;
    }
    if (target) {
      try {
        target.openTrustedLinkIn(url, "tab");
        target.focus();
        return true;
      } catch (error) {
        console.error("Zen PWA: failed to open URL in regular window", error);
        return false;
      }
    }

    if (typeof OpenBrowserWindow !== "function") return false;
    let newWindow;
    try {
      newWindow = OpenBrowserWindow();
    } catch (error) {
      console.error("Zen PWA: failed to create a regular window", error);
      return false;
    }
    if (!newWindow) return false;

    const openPage = () => {
      if (newWindow.closed) return;
      newWindow.openTrustedLinkIn(url, "tab");
      newWindow.focus();
    };

    let startupFinished = false;
    try {
      startupFinished = Boolean(newWindow.gBrowserInit?.delayedStartupFinished);
    } catch {
      startupFinished = false;
    }
    if (startupFinished) {
      try {
        openPage();
      } catch (error) {
        console.error("Zen PWA: failed to open URL in new regular window", error);
        return false;
      }
      return true;
    }

    let startupTimer = null;
    function cleanupStartupObserver() {
      if (startupTimer !== null) {
        window.clearTimeout(startupTimer);
        startupTimer = null;
      }
      try {
        Services.obs.removeObserver(observer, STARTUP_TOPIC);
      } catch (error) {
        console.error("Zen PWA: failed to remove startup observer", error);
      }
      newWindowObservers.delete(observer);
      if (typeof newWindow.removeEventListener === "function") {
        try {
          newWindow.removeEventListener("unload", onTargetWindowGone);
        } catch { /* observer + timer cleanup above still bounds the lifecycle */ }
      }
    }
    function onTargetWindowGone() {
      cleanupStartupObserver();
    }
    function observer(subject) {
      if (subject !== newWindow) return;
      cleanupStartupObserver();
      try {
        openPage();
      } catch (error) {
        console.error("Zen PWA: failed to open URL in new regular window", error);
      }
    }

    try {
      newWindowObservers.add(observer);
      Services.obs.addObserver(observer, STARTUP_TOPIC);
    } catch (error) {
      newWindowObservers.delete(observer);
      console.error("Zen PWA: failed to observe browser startup", error);
      return false;
    }

    // Bounded lifecycle: the observer is removed on startup notification
    // (above), when the target window goes away, on timeout, or when the
    // source window unloads (destroy()).
    if (typeof newWindow.addEventListener === "function") {
      try {
        newWindow.addEventListener("unload", onTargetWindowGone);
      } catch { /* timeout below still bounds the lifecycle */ }
    }
    startupTimer = window.setTimeout(cleanupStartupObserver, NEW_WINDOW_STARTUP_TIMEOUT_MS);
    return true;
  }

  function openInRegularWindow() {
    openURLInRegularWindow(currentWebURL());
  }

  function handleExternalLinkClick(event) {
    if (!isTaskbarTab() || event.defaultPrevented || event.button > 1) return;
    // Modified clicks explicitly request a separate browsing context, so they
    // route to a regular window even for same-origin, target="_self" links.
    const isModifiedClick = event.button === 1 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
    if (!isModifiedClick && event.button !== 0) return;

    const path = event.composedPath?.() || [];
    const anchor = path.find(node => node?.localName === "a" && node.href) ||
      event.target?.closest?.("a[href]");
    if (!anchor || anchor.hasAttribute("download")) return;

    let destination;
    let appOrigin;
    try {
      destination = new URL(anchor.href);
      appOrigin = new URL(getAppIdentity() || gBrowser.selectedBrowser.currentURI.spec).origin;
    } catch {
      return;
    }
    if (!["http:", "https:"].includes(destination.protocol)) return;

    const opensNewContext = anchor.target && anchor.target.toLowerCase() !== "_self";
    const isExternal = destination.origin !== appOrigin;
    if (!isModifiedClick && !opensNewContext && !isExternal) return;

    // The same physical activation can surface as both `click` and
    // `auxclick` (middle-click delivery varies); never route it twice, but
    // do suppress the duplicate event's own default action.
    const activationTime = typeof event.timeStamp === "number" ? event.timeStamp : null;
    if (activationTime !== null && lastRoutedLinkActivation &&
        lastRoutedLinkActivation.href === destination.href &&
        lastRoutedLinkActivation.type !== event.type &&
        Math.abs(activationTime - lastRoutedLinkActivation.timeStamp) <= 50) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      return;
    }

    // Route first, suppress the default only when routing actually started:
    // if no regular window can be created, the click is left untouched for
    // normal browser handling instead of being silently swallowed.
    if (!openURLInRegularWindow(destination.href)) return;
    if (activationTime !== null) {
      lastRoutedLinkActivation = {
        href: destination.href,
        timeStamp: activationTime,
        type: event.type,
      };
    }
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function installExternalLinkHandler() {
    if (!isTaskbarTab()) return;
    const browser = gBrowser?.selectedBrowser;
    const doc = browser?.contentDocument;
    if (!doc || doc === externalLinkDocument) return;
    externalLinkDocument?.removeEventListener("click", handleExternalLinkClick, true);
    externalLinkDocument?.removeEventListener("auxclick", handleExternalLinkClick, true);
    externalLinkDocument = doc;
    doc.addEventListener("click", handleExternalLinkClick, true);
    // Middle-click is delivered as `auxclick` (not `click`) in Gecko/Firefox;
    // listen for both and deduplicate same-activation pairs in the handler.
    doc.addEventListener("auxclick", handleExternalLinkClick, true);
  }

  function removeExternalLinkHandler() {
    externalLinkDocument?.removeEventListener("click", handleExternalLinkClick, true);
    externalLinkDocument?.removeEventListener("auxclick", handleExternalLinkClick, true);
    externalLinkDocument = null;
  }

  function createWindowButton(id, tooltip, command) {
    const button = document.createXULElement("toolbarbutton");
    button.id = id;
    button.className = "zen-pwa-window-button";
    button.setAttribute("tooltiptext", tooltip);
    button.setAttribute("aria-label", tooltip);
    button.setAttribute("type", "button");

    const icon = document.createXULElement("image");
    icon.className = "zen-pwa-window-button-icon";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);

    button.addEventListener("command", command);
    return button;
  }

  function createToolsMenuItem(label, iconName, command) {
    const item = document.createXULElement("menuitem");
    item.className = `zen-pwa-tools-menuitem zen-pwa-tools-menuitem-${iconName}`;
    item.setAttribute("label", label);
    item.addEventListener("command", command);
    return item;
  }

  function createNavigationButton(label, iconName, command) {
    const button = document.createXULElement("toolbarbutton");
    button.className = `zen-pwa-tools-menuitem zen-pwa-navigation-button zen-pwa-tools-menuitem-${iconName}`;
    button.setAttribute("label", "");
    button.setAttribute("tooltiptext", label);
    button.setAttribute("aria-label", label);
    button.setAttribute("type", "button");

    const icon = document.createXULElement("image");
    icon.className = `zen-pwa-navigation-icon zen-pwa-icon-${iconName}`;
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);

    button.addEventListener("command", command);
    return button;
  }

  function openSitePermissions(event) {
    const browser = gBrowser?.selectedBrowser;
    if (!browser || !currentWebURL()) {
      showCopyToast("Site permissions require a web page", true);
      return;
    }

    // Use the browser's native permission panel for the current Taskbar Tab.
    // Do not open the site in a second, ordinary browser window.
    const panel = window.gPermissionPanel;
    if (panel && typeof panel.setAnchor === "function" &&
        typeof panel.setBrowserOverride === "function" &&
        typeof panel.openPopup === "function") {
      try {
        panel.setAnchor(headerbar || toolsButton);
        panel.setBrowserOverride(browser);
        panel.openPopup(event);
        // The panel now targets the selected browser and the headerbar anchor
        // was consumed synchronously by openPopup().
        panel.setAnchor(null);
        panel.clearBrowserOverride?.();
        return;
      } catch (error) {
        panel.setAnchor(null);
        panel.clearBrowserOverride?.();
        console.error("Zen PWA: native site permission panel failed", error);
        showCopyToast("Couldn't open site permissions", true);
        return;
      }
    }

    // Older Zen/Firefox builds use the legacy identity popup. Keep this
    // within the current window rather than silently opening another window.
    const handler = window.gIdentityHandler;
    if (handler?._identityPopup && handler?._identityIconBox) {
      try {
        handler._identityPopup.hidden = false;
        handler._identityPopup.openPopup(headerbar || toolsButton, "after_start");
        handler.setPopupMessages?.(handler._identityIconBox.className);
        return;
      } catch (error) {
        console.error("Zen PWA: legacy site permission popup failed", error);
      }
    }

    showCopyToast("Site permissions are unavailable in this Zen build", true);
  }

  function openDownloads() {
    // about:downloads is Firefox's built-in downloads interface and does not
    // depend on the toolbar DownloadsPanel being present in Taskbar Tab windows.
    openRegularWindowTab("about:downloads");
  }

  function findTaskbarLauncher() {
    const appId = root.getAttribute("taskbartab");
    if (!appId || Services.appinfo.OS !== "Linux") return null;

    // XDG Base Directory: XDG_DATA_HOME must be an absolute path; unset, empty,
    // whitespace-only, relative (incl. "~/…") values are invalid and fall back
    // to $HOME/.local/share. Home is fetched lazily, only when the fallback is
    // actually needed, so a valid custom XDG_DATA_HOME never depends on it.
    const xdgDataHome = Services.env.exists("XDG_DATA_HOME")
      ? Services.env.get("XDG_DATA_HOME")
      : "";
    let directory = null;
    if (typeof xdgDataHome === "string" && xdgDataHome.trim() && xdgDataHome.startsWith("/")) {
      directory = xdgDataHome.replace(/\/+$/, "") + "/applications";
    } else {
      let home = null;
      try {
        home = Services.dirsvc.get("Home", Ci.nsIFile).path;
      } catch {
        return null;
      }
      if (!home) return null;
      directory = home.replace(/\/+$/, "") + "/.local/share/applications";
    }
    return { appId, directory };
  }

  function desktopExecArguments(execLine) {
    const args = [];
    let value = "";
    let quote = null;
    let escaped = false;

    for (const character of execLine) {
      if (escaped) {
        value += character;
        escaped = false;
      } else if (character === "\\" && quote) {
        escaped = true;
      } else if (quote) {
        if (character === quote) quote = null;
        else value += character;
      } else if (character === '"' || character === "'") {
        quote = character;
      } else if (character === " " || character === "\t") {
        if (value) args.push(value);
        value = "";
      } else {
        value += character;
      }
    }
    if (value) args.push(value);
    return args;
  }

  async function uninstallWebApp() {
    const launcher = findTaskbarLauncher();
    if (!launcher) {
      showCopyToast("Launcher removal is supported on Linux only", true);
      return;
    }

    const appName = appOverride?.name || shortAppName(initialAppTitle);
    const confirmed = Services.prompt.confirm(
      window,
      appName ? `Uninstall ${appName}` : "Uninstall Web App",
      "Remove this web app's desktop launcher? This closes the app window but keeps your browser profile, website data, and downloads."
    );
    if (!confirmed) return;

    try {
      const children = await IOUtils.getChildren(launcher.directory);
      const execMatchesApp = (content) => {
        const execLine = content.split(/\r\n|\r|\n/)
          .find(line => line.startsWith("Exec=") || line.startsWith("Exec ="));
        if (!execLine) return false;
        const args = desktopExecArguments(execLine.slice(execLine.indexOf("=") + 1));
        const taskbarIndex = args.indexOf("-taskbar-tab");
        return taskbarIndex >= 0 && args[taskbarIndex + 1] === launcher.appId;
      };
      const baseName = (path) => path.split("/").pop() || path;
      const problems = [];
      const noteProblem = (path, error) => {
        problems.push(baseName(path));
        console.error("Zen PWA: launcher problem", path, error);
      };

      // Discovery: isolate per-file failures so one unreadable or malformed
      // .desktop file cannot prevent finding the actual launcher.
      const matches = [];
      const seen = new Set();
      for (const path of children) {
        if (!path.endsWith(".desktop") || seen.has(path)) continue;
        seen.add(path);
        let content;
        try {
          content = await IOUtils.readUTF8(path);
        } catch (error) {
          noteProblem(path, error);
          continue;
        }
        if (execMatchesApp(content)) matches.push(path);
      }

      // Revalidate every candidate immediately before deleting anything: a
      // file that changed or vanished since discovery must not be deleted
      // from a stale match.
      const validated = [];
      for (const path of matches) {
        let content;
        try {
          content = await IOUtils.readUTF8(path);
        } catch (error) {
          noteProblem(path, error);
          continue;
        }
        if (execMatchesApp(content)) validated.push(path);
        else noteProblem(path, new Error("Launcher no longer matches this web app"));
      }

      if (!validated.length && !problems.length) {
        showCopyToast("Web app launcher not found", true);
        return;
      }

      // Deletion is sequential and NOT atomic: earlier successes stand even
      // if a later removal fails. Failures are isolated per file (remaining
      // candidates are still attempted) and reported by name.
      const removed = [];
      const deletionProblems = [];
      for (const path of validated) {
        try {
          await IOUtils.remove(path);
          removed.push(path);
        } catch (error) {
          deletionProblems.push(baseName(path));
          noteProblem(path, error);
        }
      }

      if (removed.length) {
        showCopyToast(problems.length
          ? `Web app uninstalled (problems: ${problems.join(", ")})`
          : "Web app uninstalled");
        // Only close when this is still the intended Taskbar Tab window and
        // every validated candidate was actually removed.
        if (!deletionProblems.length && isTaskbarTab()) {
          window.setTimeout(() => window.close(), 700);
        }
      } else {
        showCopyToast(`Couldn't remove web app launcher: ${problems.join(", ")}`, true);
      }
    } catch (error) {
      console.error("Zen PWA: failed to uninstall web app", error);
      showCopyToast("Couldn't remove web app launcher", true);
    }
  }

  async function updatePWAStatus() {
    const token = ++pwaCheckToken;
    const browser = gBrowser?.selectedBrowser;
    const doc = browser?.contentDocument;
    if (!pwaStatusMenuItem) return;
    pwaStatusMenuItem.setAttribute("label", "Checking manifest…");
    pwaStatusMenuItem.disabled = true;
    if (!doc || !["http:", "https:"].includes(doc.location?.protocol)) {
      pwaStatusMenuItem.setAttribute("label", "Manifest: not a web page");
      pwaStatusMenuItem.disabled = false;
      return;
    }

    const manifestLink = doc.querySelector('link[rel~="manifest"][href]');
    if (!manifestLink) {
      pwaStatusMenuItem.setAttribute("label", "Manifest: not found");
      pwaStatusMenuItem.disabled = false;
      pwaStatusMenuItem.setAttribute("tooltiptext", "No linked Web App Manifest was found. Select to check again.");
      return;
    }

    // A result may only update the menu if it still belongs to the same
    // request, selected browser, and document that started the check. The
    // captured document identity is re-checked after every await, on both the
    // success and error paths, so navigation/document replacement while the
    // fetch is pending makes the response stale.
    const isCurrentCheck = () => {
      try {
        return token === pwaCheckToken &&
          browser === gBrowser?.selectedBrowser &&
          doc === browser?.contentDocument;
      } catch {
        return false;
      }
    };

    try {
      const response = await doc.defaultView.fetch(manifestLink.href, {
        credentials: "same-origin",
        cache: "no-cache",
      });
      if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`);
      const manifest = await response.json();
      if (!isCurrentCheck()) return;
      const hasName = Boolean((manifest.name || manifest.short_name || "").trim());
      const hasStartURL = typeof manifest.start_url === "string" && Boolean(manifest.start_url.trim());
      const hasIcons = Array.isArray(manifest.icons) && manifest.icons.some(icon => icon?.src);
      const display = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].includes(manifest.display);
      const complete = hasName && hasStartURL && hasIcons && display;
      pwaStatusMenuItem.setAttribute(
        "label",
        complete ? "Manifest: detected" : "Manifest: incomplete"
      );
      pwaStatusMenuItem.disabled = false;
      const missingFields = [
        hasName ? null : "app name",
        hasStartURL ? null : "start URL",
        hasIcons ? null : "icons",
        display ? null : "app-style display mode",
      ].filter(Boolean);
      pwaStatusMenuItem.setAttribute(
        "tooltiptext",
        complete
          ? "A manifest with app name, start URL, icon, and app-style display mode was found. This does not guarantee installability."
          : `A manifest exists, but these fields are missing: ${missingFields.join(", ")}. This is informational, not an installability test.`
      );
    } catch (error) {
      if (!isCurrentCheck()) return;
      pwaStatusMenuItem.setAttribute("label", "Manifest: unreadable");
      pwaStatusMenuItem.disabled = false;
      pwaStatusMenuItem.setAttribute("tooltiptext", String(error));
    }
  }

  function goBack() {
    const navigation = gBrowser?.selectedBrowser?.webNavigation;
    if (navigation?.canGoBack) navigation.goBack();
  }

  function goForward() {
    const navigation = gBrowser?.selectedBrowser?.webNavigation;
    if (navigation?.canGoForward) navigation.goForward();
  }

  function reloadPage(bypassCache = false) {
    const navigation = gBrowser?.selectedBrowser?.webNavigation;
    if (!navigation) return;
    navigation.reload(
      bypassCache
        ? Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE
        : Ci.nsIWebNavigation.LOAD_FLAGS_NONE
    );
  }

  function stopLoading() {
    gBrowser?.selectedBrowser?.webNavigation?.stop(Ci.nsIWebNavigation.STOP_ALL);
  }

  function onTaskbarKeyDown(event) {
    if (!isTaskbarTab() || event.defaultPrevented || event.isComposing) return;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    const browser = gBrowser?.selectedBrowser;
    if (command && key === "l") {
      event.preventDefault();
      event.stopPropagation();
      copyCurrentURL();
    } else if (event.altKey && key === "arrowleft") {
      if (browser?.canGoBack) {
        event.preventDefault();
        event.stopPropagation();
        goBack();
      }
    } else if (event.altKey && key === "arrowright") {
      if (browser?.canGoForward) {
        event.preventDefault();
        event.stopPropagation();
        goForward();
      }
    } else if ((command && key === "r") || key === "f5") {
      event.preventDefault();
      event.stopPropagation();
      reloadPage(command && event.shiftKey);
    } else if (key === "escape" && browser?.webProgress?.isLoadingDocument) {
      event.preventDefault();
      event.stopPropagation();
      stopLoading();
    }
  }

  function updateLoadingState() {
    if (!headerbar || !isTaskbarTab()) return;
    const loading = Boolean(gBrowser?.selectedBrowser?.webProgress?.isLoadingDocument);
    headerbar.toggleAttribute("data-loading", loading);
    if (reloadMenuItem) {
      const label = loading ? "Stop" : "Reload";
      reloadMenuItem.setAttribute("tooltiptext", label);
      reloadMenuItem.setAttribute("aria-label", label);
      reloadMenuItem.toggleAttribute("data-loading", loading);
    }
  }

  function stopOrReload() {
    if (gBrowser?.selectedBrowser?.webProgress?.isLoadingDocument) {
      stopLoading();
    } else {
      reloadPage();
    }
  }

  function updateToolsMenu() {
    const browser = gBrowser?.selectedBrowser;
    const navigation = browser?.webNavigation;
    const appName = appOverride?.name || shortAppName(initialAppTitle) || "Web app";
    appInfoMenuItem?.setAttribute("label", appName);
    appInfoMenuItem?.setAttribute("acceltext", currentWebHost());
    updateConnectionStatus();
    if (copyOriginMenuItem) copyOriginMenuItem.disabled = !currentWebOrigin();
    if (backMenuItem) backMenuItem.disabled = !navigation?.canGoBack;
    if (forwardMenuItem) forwardMenuItem.disabled = !navigation?.canGoForward;

    // Keep unavailable actions visible, but make their disabled state clear.
    const hasWebURL = Boolean(currentWebURL());
    if (copyURLMenuItem) copyURLMenuItem.disabled = !hasWebURL;
    if (openWindowMenuItem) openWindowMenuItem.disabled = !hasWebURL;
    if (sitePermissionsMenuItem) sitePermissionsMenuItem.disabled = !hasWebURL;
    if (uninstallMenuItem) uninstallMenuItem.disabled = !findTaskbarLauncher();

    const hasAppIdentity = Boolean(getAppIdentity());
    if (hasAppIdentity && !appOverride) loadAppOverride();
    if (appNameMenuItem) appNameMenuItem.disabled = !hasAppIdentity;
    if (appIconMenuItem) appIconMenuItem.disabled = !hasAppIdentity;
    if (resetAppMenuItem) {
      resetAppMenuItem.disabled = !hasAppIdentity || !(appOverride?.name || appOverride?.icon);
    }

    if (uninstallMenuItem) {
      const appName = appOverride?.name || shortAppName(initialAppTitle);
      uninstallMenuItem.setAttribute(
        "label",
        !appName
          ? "Uninstall…"
          : appName.length > 16
            ? `Uninstall ${appName.slice(0, 15).trimEnd()}…`
            : `Uninstall ${appName}…`
      );
    }
  }

  function showCopyToast(message, isError = false) {
    if (!headerbar || !isTaskbarTab()) return;

    copyToastTimer && window.clearTimeout(copyToastTimer);
    copyToast?.remove();

    const toast = document.createXULElement("hbox");
    toast.className = "zen-pwa-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.toggleAttribute("data-error", isError);

    const icon = document.createXULElement("label");
    icon.className = "zen-pwa-toast-icon";
    icon.setAttribute("value", isError ? "!" : "✓");

    const label = document.createXULElement("label");
    label.className = "zen-pwa-toast-label";
    label.setAttribute("value", message);

    toast.append(icon, label);
    document.documentElement.appendChild(toast);
    copyToast = toast;

    copyToastTimer = window.setTimeout(() => {
      toast.remove();
      if (copyToast === toast) copyToast = null;
      copyToastTimer = null;
    }, 2200);
  }

  function copyCurrentURL() {
    const url = currentWebURL();
    if (!url) return;

    try {
      Cc["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Ci.nsIClipboardHelper)
        .copyString(url);
      showCopyToast("URL copied");
    } catch (error) {
      console.error("Zen PWA: failed to copy URL", error);
      showCopyToast("Couldn't copy URL", true);
    }
  }

  function createToolsButton() {
    const button = document.createXULElement("toolbarbutton");
    button.id = "zen-pwa-tools-button";
    button.className = "zen-pwa-window-button zen-pwa-tools-button";
    button.setAttribute("type", "menu");
    button.setAttribute("tooltiptext", "Tools");
    button.setAttribute("aria-label", "Tools");

    const icon = document.createXULElement("image");
    icon.className = "zen-pwa-window-button-icon";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);

    toolsPopup = document.createXULElement("menupopup");
    toolsPopup.id = "zen-pwa-tools-popup";
    // A real XUL box groups the three toolbarbuttons into one horizontal row.
    // Styling three menuitems cannot override the popup's native vertical menu layout.
    const navigationRow = document.createXULElement("hbox");
    navigationRow.className = "zen-pwa-navigation-row";
    navigationRow.setAttribute("align", "center");
    navigationRow.setAttribute("pack", "center");
    backMenuItem = createNavigationButton("Back", "back", goBack);
    forwardMenuItem = createNavigationButton("Forward", "forward", goForward);
    reloadMenuItem = createNavigationButton("Reload", "reload", stopOrReload);
    navigationRow.append(backMenuItem, forwardMenuItem, reloadMenuItem);
    copyURLMenuItem = createToolsMenuItem("Copy URL", "copy", copyCurrentURL);
    copyURLMenuItem.setAttribute("acceltext", "Ctrl+L");
    openWindowMenuItem = createToolsMenuItem(
      "Open in Zen Window",
      "open-window",
      openInRegularWindow
    );
    const settingsMenu = document.createXULElement("menu");
    settingsMenu.className = "zen-pwa-tools-menuitem zen-pwa-tools-menuitem-settings";
    settingsMenu.setAttribute("label", "Settings");
    settingsMenu.setAttribute("aria-label", "Settings");

    const settingsPopup = document.createXULElement("menupopup");
    settingsPopup.id = "zen-pwa-settings-popup";
    appNameMenuItem = createToolsMenuItem("App Name…", "app-name", customizeAppName);
    appIconMenuItem = createToolsMenuItem("App Icon…", "app-icon", chooseAppIcon);
    resetAppMenuItem = createToolsMenuItem("Reset App", "app-reset", resetAppCustomization);
    settingsPopup.append(appNameMenuItem, appIconMenuItem);
    settingsPopup.appendChild(document.createXULElement("menuseparator"));
    settingsPopup.appendChild(resetAppMenuItem);
    settingsMenu.appendChild(settingsPopup);

    // XUL menupopups only lay out menu/menuitem/separator children.
    // Use a disabled menuitem for the app identity row rather than an hbox.
    const appInfo = document.createXULElement("menuitem");
    appInfo.className = "zen-pwa-app-info";
    appInfo.disabled = true;
    appInfo.setAttribute("label", "App info");
    appInfo.setAttribute("acceltext", currentWebHost());
    appInfoMenuItem = appInfo;
    connectionStatusMenuItem = document.createXULElement("menuitem");
    connectionStatusMenuItem.className = "zen-pwa-connection-status";
    connectionStatusMenuItem.disabled = true;
    copyOriginMenuItem = createToolsMenuItem("Copy Site Address", "copy-origin", copySiteOrigin);

    sitePermissionsMenuItem = createToolsMenuItem("Site Permissions…", "permissions", openSitePermissions);
    downloadsMenuItem = createToolsMenuItem("Downloads", "downloads", openDownloads);
    pwaStatusMenuItem = createToolsMenuItem("Check Manifest", "pwa-status", updatePWAStatus);
    pwaStatusMenuItem.disabled = false;
    pwaStatusMenuItem.setAttribute("tooltiptext", "Check this website's Web App Manifest");
    uninstallMenuItem = createToolsMenuItem("Uninstall…", "uninstall", uninstallWebApp);
    uninstallMenuItem.disabled = !findTaskbarLauncher();

    toolsPopup.appendChild(appInfo);
    toolsPopup.appendChild(connectionStatusMenuItem);
    toolsPopup.appendChild(copyOriginMenuItem);
    toolsPopup.appendChild(document.createXULElement("menuseparator"));
    toolsPopup.appendChild(navigationRow);
    toolsPopup.appendChild(document.createXULElement("menuseparator"));
    toolsPopup.append(copyURLMenuItem, openWindowMenuItem);
    toolsPopup.appendChild(document.createXULElement("menuseparator"));
    toolsPopup.append(sitePermissionsMenuItem);
    toolsPopup.appendChild(uninstallMenuItem);
    toolsPopup.appendChild(document.createXULElement("menuseparator"));
    toolsPopup.append(downloadsMenuItem, pwaStatusMenuItem);
    toolsPopup.appendChild(document.createXULElement("menuseparator"));
    toolsPopup.appendChild(settingsMenu);
    toolsPopup.addEventListener("popupshowing", updateToolsMenu);
    button.append(toolsPopup);
    toolsButton = button;
    return button;
  }

  function updateWindowButtons() {
    if (!maximizeButton) return;
    const maximized = window.windowState === window.STATE_MAXIMIZED;
    maximizeButton.setAttribute(
      "data-window-state",
      maximized ? "maximized" : "normal"
    );
    maximizeButton.setAttribute(
      "tooltiptext",
      maximized ? "Restore" : "Maximize"
    );
    maximizeButton.setAttribute(
      "aria-label",
      maximized ? "Restore window" : "Maximize window"
    );
  }

  function updateHeaderbarDetails() {
    if (!headerbar || !isTaskbarTab()) return;

    const browser = gBrowser?.selectedBrowser;
    if (!appIdentity) loadAppOverride();
    // Keep the app's original title for this Taskbar Tab window.
    // Page navigation may change document.title, but should not rename the app.
    if (initialAppTitle === null) {
      const firstTitle =
        browser?.contentTitle ||
        browser?.contentDocument?.title ||
        "";
      if (firstTitle.trim()) initialAppTitle = firstTitle;
    }
    const title = appOverride?.name || initialAppTitle || "Web App";
    const iconURL = appOverride?.icon || browser?.mIconURL || "";

    titleLabel?.setAttribute("value", title);
    titleLabel?.setAttribute("tooltiptext", title);

    if (favicon) {
      if (iconURL) {
        // Use the favicon itself as a CSS alpha mask and recolor its visible
        // silhouette with Zen's accent instead of displaying its original colors.
        // JSON.stringify safely quotes and escapes the URL for CSS url(...).
        favicon.removeAttribute("src");
        favicon.removeAttribute("data-fallback");
        favicon.setAttribute("data-tinted", "true");
        favicon.style.setProperty("mask-image", `url(${JSON.stringify(iconURL)})`);
        favicon.hidden = false;
      } else {
        favicon.removeAttribute("src");
        favicon.removeAttribute("data-tinted");
        favicon.style.removeProperty("mask-image");
        favicon.setAttribute("data-fallback", "true");
        favicon.hidden = false;
      }
    }

    updateWindowButtons();
    updateLoadingState();
  }

  function onPageShow() {
    installExternalLinkHandler();
    updateHeaderbarDetails();
  }

  function onTitleChanged() {
    updateHeaderbarDetails();
  }

  function onTabAttributeModified() {
    updateHeaderbarDetails();
  }

  function findHeaderbarInsertionPoint() {
    // Older Firefox/Zen layouts expose #appcontent directly.
    const appContent = document.getElementById("appcontent");
    if (appContent?.parentNode) {
      return {
        parent: appContent.parentNode,
        before: appContent,
      };
    }

    // Current Zen Taskbar Tab windows use this nested app-content layout.
    const appContentWrapper = document.getElementById(
      "zen-appcontent-wrapper"
    );
    if (!appContentWrapper) return null;

    const navbarWrapper = document.getElementById(
      "zen-appcontent-navbar-wrapper"
    );
    return {
      parent: appContentWrapper,
      before:
        navbarWrapper?.parentNode === appContentWrapper
          ? navbarWrapper
          : appContentWrapper.firstChild,
    };
  }

  function installHeaderbar() {
    if (destroyed || !isTaskbarTab() || headerbar) return;

    const insertionPoint = findHeaderbarInsertionPoint();
    if (!insertionPoint) {
      if (!headerbarObserver) {
        headerbarObserver = new MutationObserver(() => {
          if (!isTaskbarTab()) {
            headerbarObserver.disconnect();
            headerbarObserver = null;
            return;
          }
          if (findHeaderbarInsertionPoint()) {
            headerbarObserver.disconnect();
            headerbarObserver = null;
            installHeaderbar();
          }
        });
        headerbarObserver.observe(root, { childList: true, subtree: true });
      }
      return;
    }

    headerbar = document.createXULElement("hbox");
    headerbar.id = HEADERBAR_ID;
    headerbar.setAttribute("align", "center");
    headerbar.setAttribute("role", "toolbar");
    headerbar.setAttribute("aria-label", "Web app window controls");

    favicon = document.createXULElement("image");
    favicon.id = "zen-pwa-headerbar-favicon";
    favicon.setAttribute("alt", "");
    favicon.hidden = true;

    titleLabel = document.createXULElement("label");
    titleLabel.id = "zen-pwa-headerbar-title";
    titleLabel.setAttribute("crop", "end");
    titleLabel.setAttribute("flex", "1");

    const titleArea = document.createXULElement("hbox");
    titleArea.id = "zen-pwa-headerbar-title-area";
    titleArea.setAttribute("align", "center");
    titleArea.setAttribute("flex", "1");
    titleArea.append(favicon, titleLabel);

    const controls = document.createXULElement("hbox");
    controls.id = "zen-pwa-headerbar-controls";
    controls.setAttribute("align", "center");

    const minimizeButton = createWindowButton(
      "zen-pwa-minimize",
      "Minimize",
      () => window.minimize()
    );
    maximizeButton = createWindowButton(
      "zen-pwa-maximize",
      "Maximize",
      () => {
        if (window.windowState === window.STATE_MAXIMIZED) {
          window.restore();
        } else {
          window.maximize();
        }
        updateWindowButtons();
      }
    );
    const closeButton = createWindowButton(
      "zen-pwa-close",
      "Close",
      () => window.close()
    );

    controls.append(createToolsButton(), minimizeButton, maximizeButton, closeButton);
    headerbar.append(titleArea, controls);
    insertionPoint.parent.insertBefore(headerbar, insertionPoint.before);

    window.addEventListener("pageshow", onPageShow, true);
    window.addEventListener("keydown", onTaskbarKeyDown, true);
    window.addEventListener("DOMTitleChanged", onTitleChanged, true);
    window.addEventListener("sizemodechange", updateWindowButtons);
    gBrowser?.tabContainer?.addEventListener(
      "TabAttrModified",
      onTabAttributeModified
    );
    gBrowser?.addTabsProgressListener(tabProgressListener);

    loadAppOverride();
    installExternalLinkHandler();
    updateHeaderbarDetails();
  }

  function removeHeaderbar() {
    headerbarObserver?.disconnect();
    headerbarObserver = null;

    window.removeEventListener("pageshow", onPageShow, true);
    window.removeEventListener("keydown", onTaskbarKeyDown, true);
    pwaCheckToken++;
    window.removeEventListener("DOMTitleChanged", onTitleChanged, true);
    window.removeEventListener("sizemodechange", updateWindowButtons);
    gBrowser?.tabContainer?.removeEventListener(
      "TabAttrModified",
      onTabAttributeModified
    );
    gBrowser?.removeTabsProgressListener(tabProgressListener);
    removeExternalLinkHandler();

    copyToastTimer && window.clearTimeout(copyToastTimer);
    copyToastTimer = null;
    copyToast?.remove();
    copyToast = null;

    headerbar?.remove();
    headerbar = null;
    favicon = null;
    titleLabel = null;
    maximizeButton = null;
    toolsPopup?.removeEventListener("popupshowing", updateToolsMenu);
    toolsButton?.remove();
    toolsButton = null;
    toolsPopup = null;
    backMenuItem = null;
    forwardMenuItem = null;
    reloadMenuItem = null;
    copyURLMenuItem = null;
    appInfoMenuItem = null;
    connectionStatusMenuItem = null;
    copyOriginMenuItem = null;
    openWindowMenuItem = null;
    sitePermissionsMenuItem = null;
    appNameMenuItem = null;
    appIconMenuItem = null;
    resetAppMenuItem = null;
    downloadsMenuItem = null;
    pwaStatusMenuItem = null;
    uninstallMenuItem = null;
  }

  function updateMenuItem() {
    if (!menuItem) return;
    const available = isTaskbarTab() && Boolean(currentWebURL());
    menuItem.hidden = false;
    menuItem.disabled = !available;
  }

  function stopPopupObserver() {
    popupObserver?.disconnect();
    popupObserver = null;
  }

  function installContextMenuItem() {
    if (destroyed || !isTaskbarTab() || menuItem) return;

    const popup = document.getElementById("contentAreaContextMenu");
    if (!popup) {
      if (!popupObserver) {
        popupObserver = new MutationObserver(() => {
          if (!isTaskbarTab()) {
            stopPopupObserver();
            return;
          }
          if (document.getElementById("contentAreaContextMenu")) {
            stopPopupObserver();
            installContextMenuItem();
          }
        });
        popupObserver.observe(root, { childList: true, subtree: true });
      }
      return;
    }

    stopPopupObserver();
    contextMenu = popup;
    menuItem = document.createXULElement("menuitem");
    menuItem.id = MENU_ID;
    menuItem.setAttribute("label", MENU_LABEL);
    menuItem.addEventListener("command", openInRegularWindow);

    const navigationSeparator = contextMenu.querySelector(
      "#context-sep-navigation"
    );
    if (navigationSeparator?.parentNode === contextMenu) {
      contextMenu.insertBefore(menuItem, navigationSeparator.nextSibling);
    } else {
      contextMenu.appendChild(menuItem);
    }

    contextMenu.addEventListener("popupshowing", updateMenuItem);
    updateMenuItem();
  }

  function removeContextMenuItem() {
    stopPopupObserver();
    contextMenu?.removeEventListener("popupshowing", updateMenuItem);
    menuItem?.removeEventListener("command", openInRegularWindow);
    menuItem?.remove();
    contextMenu = null;
    menuItem = null;
  }

  function syncTaskbarTabState() {
    if (isTaskbarTab()) {
      installHeaderbar();
      installContextMenuItem();
    } else {
      removeHeaderbar();
      removeContextMenuItem();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;

    if (startupObserver) {
      try {
        Services.obs.removeObserver(startupObserver, STARTUP_TOPIC);
      } catch (error) {
        console.error("Zen PWA: failed to remove startup observer", error);
      }
      startupObserver = null;
    }

    for (const observer of [...newWindowObservers]) {
      try {
        Services.obs.removeObserver(observer, STARTUP_TOPIC);
      } catch (error) {
        console.error("Zen PWA: failed to remove startup observer", error);
      }
    }
    newWindowObservers.clear();

    rootObserver?.disconnect();
    rootObserver = null;
    removeHeaderbar();
    removeContextMenuItem();
  }

  function onDelayedStartup(subject) {
    if (subject !== window) return;
    try {
      Services.obs.removeObserver(onDelayedStartup, STARTUP_TOPIC);
    } catch (error) {
      console.error("Zen PWA: failed to remove startup observer", error);
    }
    startupObserver = null;
    syncTaskbarTabState();
  }

  window.addUnloadListener?.(destroy);
  window.addEventListener("unload", destroy, { once: true });

  rootObserver = new MutationObserver(syncTaskbarTabState);
  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ["taskbartab"],
  });

  if (gBrowserInit?.delayedStartupFinished) {
    syncTaskbarTabState();
  } else {
    startupObserver = onDelayedStartup;
    Services.obs.addObserver(onDelayedStartup, STARTUP_TOPIC);
  }
})();
