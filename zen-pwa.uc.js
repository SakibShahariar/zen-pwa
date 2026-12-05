// ==UserScript==
// @name           Zen PWA
// @description    Adds an app-style headerbar and an action to open the current page in a regular Zen window
// @include        main
// ==/UserScript==

(() => {
  "use strict";

  const MENU_ID = "zen-pwa-open-in-browser-window";
  const MENU_LABEL = "Open in New Zen Window";
  const HEADERBAR_ID = "zen-pwa-headerbar";
  const STARTUP_TOPIC = "browser-delayed-startup-finished";
  const root = document.documentElement;

  let contextMenu = null;
  let menuItem = null;
  let startupObserver = null;
  let headerbar = null;
  let favicon = null;
  let titleLabel = null;
  let initialAppTitle = null;
  let maximizeButton = null;
  let headerbarObserver = null;
  let popupObserver = null;
  let rootObserver = null;
  let destroyed = false;

  const newWindowObservers = new Set();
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
    // Keep the app's original title for this Taskbar Tab window.
    // Page navigation may change document.title, but should not rename the app.
    if (initialAppTitle === null) {
      const firstTitle =
        browser?.contentTitle ||
        browser?.contentDocument?.title ||
        "";
      if (firstTitle.trim()) initialAppTitle = firstTitle;
    }
    const title = initialAppTitle || "Web App";
    const iconURL = browser?.mIconURL || "";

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
  }

  // Remove the bottom separator from website-level headers in Taskbar Tab pages.
  // This runs in the privileged browser context so it also works on cross-origin pages.
  const SITE_HEADER_STYLE_ID = "zen-pwa-site-header-cleanup";
  const SITE_HEADER_CSS = `
    :is(
      body > header,
      body > [role="banner"],
      header[role="banner"],
      [role="banner"],
      #header,
      #masthead,
      #navbar,
      .site-header,
      .app-header,
      .topbar,
      .Header
    ) {
      border-bottom: 0 !important;
      box-shadow: none !important;
    }
  `;

  function applyWebsiteHeaderStyle(event) {
    if (!isTaskbarTab()) return;
    const doc = event?.target?.nodeType === Node.DOCUMENT_NODE
      ? event.target
      : gBrowser?.selectedBrowser?.contentDocument;
    const pageRoot = doc?.documentElement;
    if (!pageRoot || doc === document) return;

    let style = doc.getElementById(SITE_HEADER_STYLE_ID);
    if (!style) {
      style = doc.createElement("style");
      style.id = SITE_HEADER_STYLE_ID;
      style.textContent = SITE_HEADER_CSS;
      (doc.head || pageRoot).appendChild(style);
    }
  }

  function onPageShow() {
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

    controls.append(minimizeButton, maximizeButton, closeButton);
    headerbar.append(titleArea, controls);
    insertionPoint.parent.insertBefore(headerbar, insertionPoint.before);

    window.addEventListener("pageshow", onPageShow, true);
    gBrowser?.selectedBrowser?.addEventListener(
      "DOMContentLoaded",
      applyWebsiteHeaderStyle,
      true
    );
    gBrowser?.selectedBrowser?.addEventListener(
      "pageshow",
      applyWebsiteHeaderStyle,
      true
    );
    applyWebsiteHeaderStyle();
    window.addEventListener("DOMTitleChanged", onTitleChanged, true);
    window.addEventListener("sizemodechange", updateWindowButtons);
    gBrowser?.tabContainer?.addEventListener(
      "TabAttrModified",
      onTabAttributeModified
    );

    updateHeaderbarDetails();
  }

  function removeHeaderbar() {
    headerbarObserver?.disconnect();
    headerbarObserver = null;

    window.removeEventListener("pageshow", onPageShow, true);
    gBrowser?.selectedBrowser?.removeEventListener(
      "DOMContentLoaded",
      applyWebsiteHeaderStyle,
      true
    );
    gBrowser?.selectedBrowser?.removeEventListener(
      "pageshow",
      applyWebsiteHeaderStyle,
      true
    );
    window.removeEventListener("DOMTitleChanged", onTitleChanged, true);
    window.removeEventListener("sizemodechange", updateWindowButtons);
    gBrowser?.tabContainer?.removeEventListener(
      "TabAttrModified",
      onTabAttributeModified
    );

    headerbar?.remove();
    headerbar = null;
    favicon = null;
    titleLabel = null;
    maximizeButton = null;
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
      Services.obs.removeObserver(startupObserver, STARTUP_TOPIC);
      startupObserver = null;
    }

    for (const observer of newWindowObservers) {
      Services.obs.removeObserver(observer, STARTUP_TOPIC);
    }
    newWindowObservers.clear();

    rootObserver?.disconnect();
    rootObserver = null;
    removeHeaderbar();
    removeContextMenuItem();
  }

  function onDelayedStartup(subject) {
    if (subject !== window) return;
    Services.obs.removeObserver(onDelayedStartup, STARTUP_TOPIC);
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

  if (gBrowserInit.delayedStartupFinished) {
    syncTaskbarTabState();
  } else {
    startupObserver = onDelayedStartup;
    Services.obs.addObserver(onDelayedStartup, STARTUP_TOPIC);
  }
})();
