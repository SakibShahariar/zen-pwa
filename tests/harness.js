"use strict";
// Black-box test harness for zen-pwa.uc.js (see docs/testing/test-coverage-audit.md §3/§8).
// Loads the unmodified userscript into a fresh VM context per scenario with fake
// document/window/Services/IOUtils globals. Node builtins only; no real Zen involved.
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const assert = require("node:assert/strict");
// Fault-injection knobs in buildScenario config (homeThrows, obsThrowOnAdd,
// obs._throwOnRemove, prefGetThrows, ioGetChildrenError, gBrowserInitUndefined)
// are reserved for the audit §6 P1 tests (T3-07, T5-11/12, TX-F1, TX-D1) and were
// exercised by the scratch audit harness; not all are used by the current P0/
// keep-green suites yet. They are kept deliberately — removing them would break
// the planned P1 tests — but unused-by-committed-tests is noted in the audit §10.1.
const CODE_PATH = path.join(__dirname, "..", "zen-pwa.uc.js");
const CODE = fs.readFileSync(CODE_PATH, "utf8");
const STARTUP = "browser-delayed-startup-finished";

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
async function flush() {
  for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r));
}

class FakeEl {
  constructor(tag, doc) {
    this.localName = String(tag || "div").toLowerCase();
    this.tagName = this.localName;
    this._doc = doc || null;
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.listeners = new Map(); // type -> [{fn,capture}]
    this.rawAdds = new Map();
    this._id = "";
    this.className = "";
    this.hidden = false;
    this.disabled = false;
    this.style = {
      _p: {},
      setProperty(k, v) { this._p[k] = v; },
      removeProperty(k) { delete this._p[k]; },
    };
  }
  set id(v) {
    if (this._doc && this._id && this._doc._byId.get(this._id) === this) this._doc._byId.delete(this._id);
    this._id = v;
    if (this._doc && v) this._doc._byId.set(v, this);
  }
  get id() { return this._id; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.children.indexOf(this);
    return i >= 0 && i + 1 < this.parentNode.children.length ? this.parentNode.children[i + 1] : null;
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  toggleAttribute(k, force) {
    if (force === undefined) force = !this.attributes.has(k);
    if (force) this.attributes.set(k, "true"); else this.attributes.delete(k);
    return force;
  }
  append(...nodes) { for (const n of nodes) this.appendChild(n); }
  appendChild(n) {
    if (!n) return n;
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  insertBefore(n, before) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    const i = before ? this.children.indexOf(before) : -1;
    if (i < 0) this.children.push(n); else this.children.splice(i, 0, n);
    return n;
  }
  remove() {
    if (this.parentNode) {
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) this.parentNode.children.splice(i, 1);
      this.parentNode = null;
    }
    // DOM-registry cleanup: a removed element is no longer findable by id,
    // mirroring document.getElementById searching only the live tree.
    if (this._doc && this._id && this._doc._byId.get(this._id) === this) this._doc._byId.delete(this._id);
    this._removed = true;
  }
  addEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture);
    this.rawAdds.set(type, (this.rawAdds.get(type) || 0) + 1);
    const arr = this.listeners.get(type) || [];
    if (!arr.some(h => h.fn === fn && h.capture === capture)) arr.push({ fn, capture });
    this.listeners.set(type, arr);
  }
  removeEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture);
    const arr = this.listeners.get(type) || [];
    this.listeners.set(type, arr.filter(h => !(h.fn === fn && h.capture === capture)));
  }
  // Minimal descendant search for "#id" and bare tag selectors (enough for
  // production's querySelector("#context-sep-navigation") call, which picks the
  // insertBefore branch over the appendChild fallback branch).
  querySelector(sel) {
    const byId = typeof sel === "string" && sel.startsWith("#");
    const want = byId ? sel.slice(1) : String(sel).toLowerCase();
    const walk = (el) => {
      for (const child of el.children) {
        if (byId ? child._id === want : child.localName === want) return child;
        const hit = walk(child);
        if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
  closest() { return null; }
  handlerCount(type) { return (this.listeners.get(type) || []).length; }
  // Browser-like: listener exceptions are reported (captured in the returned
  // outs as {__threw}) rather than propagated to the dispatcher. Tests that
  // care must assert via assertNoThrew(outs) — awaiting dispatch alone never
  // proves the handler did not throw.
  async dispatch(type, ev = {}) {
    if (ev && typeof ev === "object" && !ev.type) ev.type = type;
    const arr = [...(this.listeners.get(type) || [])];
    const out = [];
    for (const h of arr) { try { out.push(await h.fn(ev)); } catch (e) { out.push({ __threw: String(e && e.message || e) }); } }
    return out;
  }
}

class FakeContentDoc {
  constructor(opts = {}) {
    this.location = { protocol: opts.protocol || "https:" };
    this.title = opts.title || "";
    this.listeners = new Map();
    this.rawAdds = new Map();
    this.manifestLink = opts.manifestLink !== undefined ? opts.manifestLink : { href: "https://app.example/manifest.webmanifest" };
    this.fetchImpl = opts.fetchImpl || (async () => ({ ok: true, status: 200, json: async () => ({ name: "App", short_name: "App", start_url: "/", icons: [{ src: "/icon.png" }], display: "standalone" }) }));
    this.defaultView = { fetch: (url, init) => { this.lastFetch = { url, init }; return this.fetchImpl(url, init); } };
  }
  querySelector(sel) {
    if (sel.includes("manifest")) return this.manifestLink;
    return null;
  }
  hrefForManifest() { return this.manifestLink && this.manifestLink.href; }
  addEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture);
    this.rawAdds.set(type, (this.rawAdds.get(type) || 0) + 1);
    const arr = this.listeners.get(type) || [];
    if (!arr.some(h => h.fn === fn && h.capture === capture)) arr.push({ fn, capture });
    this.listeners.set(type, arr);
  }
  removeEventListener(type, fn, opts) {
    const capture = opts === true || (opts && opts.capture);
    const arr = this.listeners.get(type) || [];
    this.listeners.set(type, arr.filter(h => !(h.fn === fn && h.capture === capture)));
  }
  listenerTypes() { return [...this.listeners.keys()].filter(t => (this.listeners.get(t) || []).length); }
  handlerCount(type) { return (this.listeners.get(type) || []).length; }
  async dispatch(type, ev) {
    if (ev && typeof ev === "object" && !ev.type) ev.type = type;
    const arr = [...(this.listeners.get(type) || [])];
    const out = [];
    for (const h of arr) { try { out.push(await h.fn(ev)); } catch (e) { out.push({ __threw: String(e && e.message || e) }); } }
    return out;
  }
}

function makeFakeRegularWindow(doc) {
  const w = {
    closed: false,
    gBrowser: {},
    document: { documentElement: new FakeEl("html", null) },
    openCalls: [],
    focusCalls: 0,
    openTrustedLinkIn(url, where) { this.openCalls.push({ url, where }); if (this._openThrows) throw new Error("openTrustedLinkIn failed (mock)"); },
    focus() { this.focusCalls++; },
  };
  return w;
}

function buildScenario(config = {}) {
  const errors = [];
  const logs = [];
  // document
  const docObj = {
    _byId: new Map(),
    allCreated: [],
    createXULElement(tag) { const el = new FakeEl(tag, this); this.allCreated.push(el); return el; },
    getElementById(id) { return this._byId.get(id) || null; },
  };
  const root = new FakeEl("html", docObj);
  docObj.documentElement = root;
  root.setAttribute("taskbartab", config.appId !== undefined ? config.appId : "app-123");
  if (config.noTaskbarAttr) root.removeAttribute("taskbartab");
  const wrapper = new FakeEl("vbox", docObj);
  const appcontent = new FakeEl("vbox", docObj); appcontent.id = "appcontent";
  wrapper.appendChild(appcontent);
  root.appendChild(wrapper);
  const contextMenu = new FakeEl("menupopup", docObj); contextMenu.id = "contentAreaContextMenu";
  const sep = new FakeEl("menuseparator", docObj); sep.id = "context-sep-navigation";
  contextMenu.appendChild(sep);
  root.appendChild(contextMenu);

  const contentDoc = config.contentDoc || new FakeContentDoc(config.contentDocOpts || {});
  const browserObj = {
    currentURI: config.currentURI || { scheme: "https", spec: "https://app.example/home", host: "app.example" },
    contentDocument: contentDoc,
    contentTitle: config.contentTitle || "MyApp | Home",
    mIconURL: "",
    canGoBack: false, canGoForward: false,
    webNavigation: { canGoBack: false, canGoForward: false, goBack() {}, goForward() {}, reload() {}, stop() {} },
    webProgress: { isLoadingDocument: false },
  };
  const tabContainer = new FakeEl("tabs", docObj);
  const gBrowser = {
    selectedBrowser: browserObj,
    tabContainer,
    progressListener: null,
    addCalls: 0, removeCalls: 0,
    addTabsProgressListener(fn) { this.progressListener = fn; this.addCalls++; },
    removeTabsProgressListener(fn) { if (this.progressListener === fn) this.progressListener = null; this.removeCalls++; },
  };
  const gBrowserInit = config.gBrowserInitUndefined ? undefined : { delayedStartupFinished: config.delayedStartupFinished !== undefined ? config.delayedStartupFinished : true };

  // window
  const win = {
    _listeners: new Map(), _rawAdds: new Map(), _unloadFns: [], _timers: [], _nextTimer: 1,
    closed: false, closeCalls: 0, STATE_MAXIMIZED: 2, windowState: 1,
    addEventListener(type, fn, opts) {
      const capture = opts === true || (opts && opts.capture);
      this._rawAdds.set(type, (this._rawAdds.get(type) || 0) + 1);
      const arr = this._listeners.get(type) || [];
      if (!arr.some(h => h.fn === fn && h.capture === capture)) arr.push({ fn, capture });
      this._listeners.set(type, arr);
    },
    removeEventListener(type, fn, opts) {
      const capture = opts === true || (opts && opts.capture);
      const arr = this._listeners.get(type) || [];
      this._listeners.set(type, arr.filter(h => !(h.fn === fn && h.capture === capture)));
    },
    addUnloadListener(fn) { this._unloadFns.push(fn); },
    setTimeout(fn, ms) { const id = this._nextTimer++; this._timers.push({ id, fn, ms }); return id; },
    clearTimeout(id) { this._timers = this._timers.filter(t => t.id !== id); },
    close() { this.closed = true; this.closeCalls++; },
    minimize() {}, maximize() {}, restore() {}, focus() {},
    listenerCount(type) { return (this._listeners.get(type) || []).length; },
  };

  // Services
  const envMap = config.envMap || {}; // absent key = unset
  const prefStore = { ...(config.prefStore || {}) };
  const obsRegistry = new Map(); // topic -> Set
  const obs = {
    addCalls: [], removeCalls: [],
    _throwOnAdd: !!config.obsThrowOnAdd,
    _throwOnRemove: false,
    addObserver(fn, topic) {
      this.addCalls.push(topic);
      if (this._throwOnAdd) throw new Error("addObserver failed (mock)");
      if (!obsRegistry.has(topic)) obsRegistry.set(topic, new Set());
      obsRegistry.get(topic).add(fn);
    },
    removeObserver(fn, topic) {
      this.removeCalls.push(topic);
      if (this._throwOnRemove) throw new Error("removeObserver failed (mock)");
      const s = obsRegistry.get(topic); if (s) s.delete(fn);
    },
    notify(subject, topic = STARTUP) {
      const s = obsRegistry.get(topic); if (!s) return [];
      const out = [];
      for (const fn of [...s]) { try { out.push(fn(subject, topic)); } catch (e) { out.push({ __threw: String(e.message || e) }); } }
      return out;
    },
    count(topic = STARTUP) { const s = obsRegistry.get(topic); return s ? s.size : 0; },
  };
  const regularWindows = config.regularWindows || [makeFakeRegularWindow()];
  const Services = {
    prefs: {
      getStringPref(name, def) { if (config.prefGetThrows) throw new Error("getStringPref failed (mock)"); return name in prefStore ? prefStore[name] : def; },
      setStringPref(name, v) { prefStore[name] = v; },
    },
    prompt: {
      confirm: () => config.confirm !== undefined ? config.confirm : true,
      prompt: () => false,
    },
    wm: {
      getEnumerator() {
        let i = 0;
        return { hasMoreElements: () => i < regularWindows.length, getNext: () => regularWindows[i++] };
      },
    },
    obs,
    env: {
      exists: k => Object.prototype.hasOwnProperty.call(envMap, k),
      get: k => envMap[k],
    },
    dirsvc: {
      get(name) { if (config.homeThrows) throw new Error("Home dirsvc failed (mock)"); return { path: config.homePath || "/home/test" }; },
    },
    appinfo: { OS: config.os || "Linux" },
    io: { newFileURI: f => ({ spec: "file://" + (f && f.path) }) },
  };
  const Ci = {
    nsIFile: {}, nsIClipboardHelper: {},
    nsIWebProgressListener: { STATE_IS_NETWORK: 0x80000, STATE_START: 1, STATE_STOP: 2 },
    nsIWebNavigation: { LOAD_FLAGS_NONE: 0, LOAD_FLAGS_BYPASS_CACHE: 16, STOP_ALL: 1 },
    nsIFilePicker: { modeOpen: 0, filterImages: 1, returnOK: 0 },
  };
  const Cc = {
    "@mozilla.org/filepicker;1": { createInstance: () => ({ init() {}, appendFilters() {}, open() {}, file: null }) },
    "@mozilla.org/widget/clipboardhelper;1": { getService: () => ({ copyString() {} }) },
  };
  const io = {
    getChildrenCalls: [], readCalls: [], removeCalls: [], removedOk: [],
    files: config.ioFiles || {}, // path->string content, or {readError:true}
    children: config.ioChildren || [],
    removePlan: config.ioRemovePlan || {}, // path-> array of "ok"|"fail" consumed per call
    async getChildren(p) {
      this.getChildrenCalls.push(p);
      if (config.ioGetChildrenError) throw new Error(config.ioGetChildrenError);
      return [...this.children];
    },
    async readUTF8(p) {
      this.readCalls.push(p);
      const e = this.files[p];
      if (e === undefined) throw new Error("ENOENT no such file (mock): " + p);
      // Include the path so per-file error reporting is observable in logs/toasts.
      if (e && e.readError) throw new Error((e.readError || "read failed") + " (mock): " + p);
      return String(e);
    },
    async remove(p) {
      this.removeCalls.push(p);
      const plan = this.removePlan[p];
      let act = "ok";
      if (Array.isArray(plan) && plan.length) act = plan.shift();
      if (act === "fail") throw new Error("remove failed (mock): " + p);
      this.removedOk.push(p);
    },
  };

  let openBrowserWindowCalls = 0;
  const openFactory = config.openBrowserWindowFactory; // fn(callNo)->window|null|undefined, or undefined means global undefined
  const sandbox = {
    document: docObj,
    window: win,
    Services, Ci, Cc, IOUtils: io,
    gBrowser, gBrowserInit,
    MutationObserver: class {
      constructor(cb) { this.cb = cb; this.disconnected = false; (sandbox.__moInstances = sandbox.__moInstances || []).push(this); }
      observe() { this.observedTarget = true; }
      disconnect() { this.disconnected = true; }
    },
    console: { log: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push("console.error: " + a.map(String).join(" ")), warn: (...a) => logs.push(a.join(" ")) },
    URL,
    // Bare-global timers map onto the same captured fake-timer queue as
    // window.setTimeout (a bare VM context has neither timer global), so a
    // future fix using global setTimeout is fired by the same test mechanics
    // as window.setTimeout. queueMicrotask is the real one (deterministic).
    setTimeout: (fn, ms) => win.setTimeout(fn, ms),
    clearTimeout: (id) => win.clearTimeout(id),
    queueMicrotask: (fn) => queueMicrotask(fn),
  };
  sandbox.__moInstances = [];
  if (openFactory !== undefined) {
    sandbox.OpenBrowserWindow = () => { openBrowserWindowCalls++; return openFactory(openBrowserWindowCalls); };
  }
  // if undefined: leave absent -> typeof OpenBrowserWindow === "undefined"

  let loadError = null;
  try {
    vm.createContext(sandbox);
    vm.runInContext(CODE, sandbox, { filename: "zen-pwa.uc.js" });
  } catch (e) { loadError = String(e && e.stack || e); }

  const env = {
    config, sandbox, docObj, root, contentDoc, browserObj, gBrowser, win, Services, obs, io,
    regularWindows, logs, errors, loadError, prefStore,
    moInstances: sandbox.__moInstances,
    get openBrowserWindowCalls() { return openBrowserWindowCalls; },
    createdByLabel(pred) { return docObj.allCreated.find(el => { const l = el.getAttribute("label"); return l !== null && pred(l); }); },
    toasts() {
      return docObj.allCreated.filter(el => (el.className || "").includes("zen-pwa-toast"))
        .map(el => el.children.map(c => c.getAttribute("value")).join(" | "));
    },
    triggerUnload() {
      const errs = [];
      for (const fn of [...win._unloadFns]) { try { fn(); } catch (e) { errs.push(String(e.message || e)); } }
      const arr = win._listeners.get("unload") || [];
      for (const h of [...arr]) { try { h.fn(); } catch (e) { errs.push(String(e.message || e)); } }
      win._listeners.set("unload", []);
      return errs;
    },
    rootObserver() { return this.moInstances[0]; },
  };
  return env;
}

function makeAnchor(opts = {}) {
  const a = {
    localName: "a",
    href: opts.href !== undefined ? opts.href : "https://app.example/other",
    target: opts.target || "",
    _attrs: new Set(opts.download ? ["download"] : []),
    hasAttribute(n) { return this._attrs.has(n); },
    closest() { return this; },
  };
  return a;
}
function makeEvent(anchor, opts = {}) {
  const ev = {
    timeStamp: opts.timeStamp,
    defaultPrevented: !!opts.defaultPrevented,
    button: opts.button !== undefined ? opts.button : 0,
    ctrlKey: !!opts.ctrlKey, metaKey: !!opts.metaKey, shiftKey: !!opts.shiftKey, altKey: !!opts.altKey,
    target: anchor,
    prevented: false, stopped: false, immediateStopped: false,
    preventDefault() { this.prevented = true; this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; },
    stopImmediatePropagation() { this.immediateStopped = true; },
    composedPath() { return opts.composedPath !== undefined ? opts.composedPath : [anchor]; },
  };
  return ev;
}

function manifestItem(env) {
  return env.docObj.allCreated.find(el => el.getAttribute("label") === "Check Manifest") ||
         env.docObj.allCreated.find(el => (el.getAttribute("label") || "").startsWith("Manifest:"));
}
function uninstallItem(env) {
  return env.docObj.allCreated.find(el => (el.getAttribute("label") || "").startsWith("Uninstall"));
}
// Assert a dispatch/notify outs array contains no captured handler exception.
function assertNoThrew(outs, label = "handler") {
  assert.ok(!JSON.stringify(outs || []).includes("__threw"),
    `${label} threw: ${JSON.stringify(outs)}`);
}

// A newly-created regular Zen window whose delayed startup has not finished.
// close() marks it closed and fires "unload" then "close" listeners, modelling
// a chrome window going away — distinct from a startup timeout expiring.
function makePendingWindow(opts = {}) {
  const listeners = new Map();
  const w = {
    closed: false,
    gBrowser: {},
    gBrowserInit: { delayedStartupFinished: opts.finished !== undefined ? opts.finished : false },
    document: { documentElement: new FakeEl("html", null) },
    openCalls: [], focusCalls: 0,
    openTrustedLinkIn(url, where) {
      this.openCalls.push({ url, where });
      if (opts.openThrows) throw new Error("openTrustedLinkIn failed (mock)");
    },
    focus() { this.focusCalls++; },
    addEventListener(type, fn) {
      const arr = listeners.get(type) || [];
      if (!arr.includes(fn)) arr.push(fn);
      listeners.set(type, arr);
    },
    removeEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) || []).filter(f => f !== fn));
    },
    listenerCount(type) { return (listeners.get(type) || []).length; },
    fire(type) { for (const fn of [...(listeners.get(type) || [])]) fn({ type }); },
    close() {
      if (this.closed) return;
      this.closed = true;
      this.fire("unload");
      this.fire("close");
    },
  };
  return w;
}

async function clickAnchor(env, anchorOpts, evOpts = {}) {
  const anchor = makeAnchor(anchorOpts);
  const ev = makeEvent(anchor, evOpts);
  const outs = await env.contentDoc.dispatch("click", ev);
  await flush();
  return { anchor, ev, outs };
}

module.exports = {
  STARTUP, deferred, flush, assertNoThrew,
  FakeEl, FakeContentDoc, makeFakeRegularWindow, makePendingWindow,
  buildScenario, makeAnchor, makeEvent,
  manifestItem, uninstallItem, clickAnchor,
};
