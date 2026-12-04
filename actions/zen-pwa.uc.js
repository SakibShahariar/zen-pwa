// ==UserScript==
// @name           Zen PWA Actions
// @description    Adds a Taskbar Tab action to open the current page in a regular Zen window
// @include        main
// ==/UserScript==

(() => {
  "use strict";

  const MENU_ID = "zen-pwa-open-in-browser-window";
  const MENU_LABEL = "Open in New Zen Window";
  const STARTUP_TOPIC = "browser-delayed-startup-finished";
  const root = document.documentElement;

  let contextMenu = null;
  let menuItem = null;
  let startupObserver = null;
  let newWindowObservers = new Set();
  let rootObserver = null;
  let popupObserver = null;
  let destroyed = false;

  const isTaskbarTab = () => root.hasAttribute("taskbartab");

  function currentWebURL() {
    const uri = gBrowser?.selectedBrowser?.currentURI;
    if (!uri || !["http", "https"].includes(uri.scheme)) return null;
    return uri.spec;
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

  function openInRegularWindow() {
    if (!isTaskbarTab()) return;

    const url = currentWebURL();
    if (!url) return;

    const target = findRegularWindow();
    if (target) {
      target.openTrustedLinkIn(url, "tab");
      target.focus();
      return;
    }

    if (typeof OpenBrowserWindow !== "function") return;
    const newWindow = OpenBrowserWindow();
    if (!newWindow) return;

    const openPage = () => {
      if (newWindow.closed) return;
      newWindow.openTrustedLinkIn(url, "tab");
      newWindow.focus();
    };

    if (newWindow.gBrowserInit?.delayedStartupFinished) {
      openPage();
      return;
    }

    const observer = subject => {
      if (subject !== newWindow) return;
      Services.obs.removeObserver(observer, STARTUP_TOPIC);
      newWindowObservers.delete(observer);
      openPage();
    };

    newWindowObservers.add(observer);
    Services.obs.addObserver(observer, STARTUP_TOPIC);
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
      // Some browser builds create popup elements after delayed startup.
      // Keep watching until the page context menu is actually in the document.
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

    const navigationSeparator = contextMenu.querySelector("#context-sep-navigation");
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
      installContextMenuItem();
    } else {
      removeContextMenuItem();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;

    if (startupObserver) {
      Services.obs.removeObserver(startupObserver, STARTUP_TOPIC);
      startupObserver = null;
    }

    for (const observer of newWindowObservers) {
      Services.obs.removeObserver(observer, STARTUP_TOPIC);
    }
    newWindowObservers.clear();

    rootObserver?.disconnect();
    rootObserver = null;
    removeContextMenuItem();
  }

  function onDelayedStartup(subject) {
    if (subject !== window) return;
    Services.obs.removeObserver(onDelayedStartup, STARTUP_TOPIC);
    startupObserver = null;
    syncTaskbarTabState();
  }

  // Sine must be able to clean this script up when the mod is disabled or
  // updated, not only when the browser window itself closes.
  window.addUnloadListener?.(destroy);
  window.addEventListener("unload", destroy, { once: true });

  // Taskbar Tab state may be applied after the chrome document is created.
  // Watch only this root attribute; ordinary browser windows never receive
  // context-menu changes.
  rootObserver = new MutationObserver(syncTaskbarTabState);
  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ["taskbartab"],
  });

  if (gBrowserInit.delayedStartupFinished) {
    syncTaskbarTabState();
  } else {
    startupObserver = onDelayedStartup;
    Services.obs.addObserver(onDelayedStartup, STARTUP_TOPIC);
  }
})();
