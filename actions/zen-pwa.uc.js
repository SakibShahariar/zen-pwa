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

  // Sine loads scripts in ordinary browser windows too. Never touch those.
  if (!root.hasAttribute("taskbartab")) return;

  let contextMenu = null;
  let menuItem = null;
  let startupObserver = null;
  let newWindowObserver = null;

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

    // Keep the observer local to this launch so repeated invocations cannot
    // overwrite a pending observer.
    const observer = subject => {
      if (subject !== newWindow) return;
      Services.obs.removeObserver(observer, STARTUP_TOPIC);
      if (newWindowObserver === observer) newWindowObserver = null;
      openPage();
    };

    if (newWindowObserver) {
      Services.obs.removeObserver(newWindowObserver, STARTUP_TOPIC);
    }
    newWindowObserver = observer;
    Services.obs.addObserver(observer, STARTUP_TOPIC);
  }

  function updateMenuItem() {
    if (!menuItem) return;
    const available = Boolean(currentWebURL());
    menuItem.hidden = !available;
    menuItem.disabled = !available;
  }

  function installContextMenuItem() {
    contextMenu = document.getElementById("contentAreaContextMenu");
    if (!contextMenu || document.getElementById(MENU_ID)) return;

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

  function destroy() {
    if (startupObserver) {
      Services.obs.removeObserver(startupObserver, STARTUP_TOPIC);
      startupObserver = null;
    }
    if (newWindowObserver) {
      Services.obs.removeObserver(newWindowObserver, STARTUP_TOPIC);
      newWindowObserver = null;
    }
    contextMenu?.removeEventListener("popupshowing", updateMenuItem);
    menuItem?.removeEventListener("command", openInRegularWindow);
    menuItem?.remove();
    contextMenu = null;
    menuItem = null;
  }

  function onDelayedStartup(subject) {
    if (subject !== window) return;
    Services.obs.removeObserver(onDelayedStartup, STARTUP_TOPIC);
    startupObserver = null;
    installContextMenuItem();
  }

  window.addEventListener("unload", destroy, { once: true });

  if (gBrowserInit.delayedStartupFinished) {
    installContextMenuItem();
  } else {
    startupObserver = onDelayedStartup;
    Services.obs.addObserver(onDelayedStartup, STARTUP_TOPIC);
  }
})();
