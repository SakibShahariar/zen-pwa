"use strict";
// Characterization tests: behaviors that are CORRECT in current zen-pwa.uc.js and
// must stay green through any fixes for issues #1-#5. Mock-harness only (see
// docs/testing/test-coverage-audit.md §3): these prove code-path logic under fake
// globals, NOT real Zen behavior.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  buildScenario, makeAnchor, makeEvent, deferred, flush, assertNoThrew,
  FakeContentDoc, makePendingWindow,
  manifestItem, uninstallItem, clickAnchor,
} = require("./harness");

function assertLoaded(env) {
  assert.equal(env.loadError, null, `script should load without throwing:\n${env.loadError}`);
}
const DIR = "/home/test/.local/share/applications";

/* ---------------- #1 click routing (keep-green) ---------------- */

test("#1 plain same-origin click stays in-app (not routed, not prevented)", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://app.example/other" }, {});
  assert.equal(env.regularWindows[0].openCalls.length, 0);
  assert.equal(ev.prevented, false);
});

test("#1 plain cross-origin click routed once and prevents default", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.deepEqual(env.regularWindows[0].openCalls, [{ url: "https://other.example/x", where: "tab" }]);
  assert.equal(ev.prevented, true);
  assert.equal(ev.stopped, true);
  assert.equal(ev.immediateStopped, true);
});

test("#1 Ctrl+click cross-origin routed once", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://other.example/x" }, { ctrlKey: true });
  assert.equal(env.regularWindows[0].openCalls.length, 1);
  assert.equal(ev.prevented, true);
});

test("#1 target=_blank same-origin plain routed", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://app.example/other", target: "_blank" }, {});
  assert.equal(env.regularWindows[0].openCalls.length, 1);
  assert.equal(ev.prevented, true);
});

test("#1 target=_blank + Ctrl same-origin routed exactly once", async () => {
  const env = buildScenario({}); assertLoaded(env);
  await clickAnchor(env, { href: "https://app.example/other", target: "_blank" }, { ctrlKey: true });
  assert.equal(env.regularWindows[0].openCalls.length, 1);
});

test("#1 target=_BLANK (uppercase) and target=_parent same-origin routed", async () => {
  for (const target of ["_BLANK", "_parent"]) {
    const env = buildScenario({}); assertLoaded(env);
    await clickAnchor(env, { href: "https://app.example/other", target }, {});
    assert.equal(env.regularWindows[0].openCalls.length, 1, target);
  }
});

test("#1 download anchors preserved (plain and Ctrl, cross-origin)", async () => {
  for (const evOpts of [{}, { ctrlKey: true }]) {
    const env = buildScenario({}); assertLoaded(env);
    const { ev } = await clickAnchor(env, { href: "https://other.example/f", download: true }, evOpts);
    assert.equal(env.regularWindows[0].openCalls.length, 0);
    assert.equal(ev.prevented, false);
  }
});

test("#1 non-HTTP(S) schemes preserved (mailto:, javascript:)", async () => {
  for (const href of ["mailto:a@b.example", "javascript:void(0)"]) {
    const env = buildScenario({}); assertLoaded(env);
    const { ev } = await clickAnchor(env, { href }, {});
    assert.equal(env.regularWindows[0].openCalls.length, 0, href);
    assert.equal(ev.prevented, false, href);
  }
});

test("#1 already-defaultPrevented and right-click (button=2) left alone", async () => {
  const env1 = buildScenario({}); assertLoaded(env1);
  const r1 = await clickAnchor(env1, { href: "https://other.example/x" }, { defaultPrevented: true });
  assert.equal(env1.regularWindows[0].openCalls.length, 0);
  assert.equal(r1.ev.prevented, false);
  const env2 = buildScenario({}); assertLoaded(env2);
  const r2 = await clickAnchor(env2, { href: "https://other.example/x" }, { button: 2 });
  assert.equal(env2.regularWindows[0].openCalls.length, 0);
  assert.equal(r2.ev.prevented, false);
});

test("#1 nested <span> inside cross-origin <a> routed via composedPath", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const anchor = makeAnchor({ href: "https://other.example/x" });
  const span = { localName: "span", href: undefined };
  const ev = makeEvent(span, { composedPath: [span, anchor] });
  ev.target = { closest: () => anchor };
  await env.contentDoc.dispatch("click", ev); await flush();
  assert.equal(env.regularWindows[0].openCalls.length, 1);
  assert.equal(ev.prevented, true);
});

test("#1 click with no anchor anywhere: ignored, no throw, not prevented", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const ev = makeEvent(null, { composedPath: [] });
  ev.target = { closest: () => null };
  const outs = await env.contentDoc.dispatch("click", ev); await flush();
  assert.equal(ev.prevented, false);
  assert.ok(!JSON.stringify(outs).includes("__threw"), JSON.stringify(outs));
});

/* ---------------- #2 manifest lifecycle (keep-green) ---------------- */

function completeManifest() {
  return { ok: true, status: 200, json: async () => ({ name: "A", start_url: "/", icons: [{ src: "/i" }], display: "standalone" }) };
}

test("#2 overlapping checks: newer supersedes older", async () => {
  const d1 = deferred(), d2 = deferred();
  let call = 0;
  const doc1 = new FakeContentDoc({ fetchImpl: () => (++call === 1 ? d1.promise : d2.promise) });
  const env = buildScenario({ contentDoc: doc1 }); assertLoaded(env);
  const item = manifestItem(env);
  const p1 = item.dispatch("command", {}); await flush();
  const p2 = item.dispatch("command", {}); await flush();
  d2.resolve(completeManifest()); await p2; await flush();
  assert.equal(item.getAttribute("label"), "Manifest: detected");
  d1.resolve({ ok: true, status: 200, json: async () => ({ name: "OldIncomplete" }) });
  await p1; await flush();
  assert.equal(item.getAttribute("label"), "Manifest: detected");
});

test("#2 stale SUCCESS after selected-browser switch ignored", async () => {
  const d1 = deferred();
  const doc1 = new FakeContentDoc({ fetchImpl: () => d1.promise });
  const env = buildScenario({ contentDoc: doc1 }); assertLoaded(env);
  const item = manifestItem(env);
  const p = item.dispatch("command", {}); await flush();
  env.gBrowser.selectedBrowser = { ...env.browserObj, contentDocument: new FakeContentDoc({}) };
  d1.resolve(completeManifest()); await p; await flush();
  assert.equal(item.getAttribute("label"), "Checking manifest…");
});

test("#2 in-flight check after teardown (attr removal) ignored silently", async () => {
  const d1 = deferred();
  const doc1 = new FakeContentDoc({ fetchImpl: () => d1.promise });
  const env = buildScenario({ contentDoc: doc1 }); assertLoaded(env);
  const item = manifestItem(env);
  const p = item.dispatch("command", {}); await flush();
  assert.equal(item.getAttribute("label"), "Checking manifest…");
  env.root.removeAttribute("taskbartab");
  env.rootObserver().cb(); // teardown: removeHeaderbar token++ + nulls menu item
  d1.resolve(completeManifest());
  const outs = await p; await flush();
  assertNoThrew(outs, "manifest check after teardown");
  // Stale success must not overwrite the (now-detached) item's label.
  assert.equal(item.getAttribute("label"), "Checking manifest…");
  // Teardown really happened: headerbar gone from the live registry and the
  // content-document click handler removed.
  assert.equal(env.docObj.getElementById("zen-pwa-headerbar"), null);
  assert.equal(env.contentDoc.handlerCount("click"), 0);
});

test("#2 current-document outcomes: detected / incomplete / unreadable / not found / not a web page", async () => {
  const cases = [
    { name: "complete", doc: new FakeContentDoc({ fetchImpl: async () => completeManifest() }), expect: "Manifest: detected" },
    { name: "incomplete", doc: new FakeContentDoc({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ name: "A" }) }) }), expect: "Manifest: incomplete" },
    { name: "http 500", doc: new FakeContentDoc({ fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }) }), expect: "Manifest: unreadable" },
    { name: "malformed json", doc: new FakeContentDoc({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new Error("bad json"); } }) }), expect: "Manifest: unreadable" },
    { name: "no link", doc: new FakeContentDoc({ manifestLink: null }), expect: "Manifest: not found" },
    { name: "non-web doc", doc: new FakeContentDoc({ protocol: "about:" }), expect: "Manifest: not a web page" },
  ];
  for (const c of cases) {
    const env = buildScenario({ contentDoc: c.doc }); assertLoaded(env);
    const item = manifestItem(env);
    const outs = await item.dispatch("command", {}); await flush();
    assertNoThrew(outs, `manifest outcome ${c.name}`);
    assert.equal(item.getAttribute("label"), c.expect, c.name);
    assert.equal(item.disabled, false, `${c.name}: terminal state re-enables the item`);
  }
});

/* ---------------- #3 XDG handling (keep-green cases) ---------------- */

async function resolvedApplicationsDir(envMap, homePath = "/home/test") {
  const env = buildScenario({ envMap, homePath }); assertLoaded(env);
  await uninstallItem(env).dispatch("command", {}); await flush();
  return env.io.getChildrenCalls[0];
}

test("#3 unset XDG_DATA_HOME falls back to $HOME/.local/share/applications", async () => {
  assert.equal(await resolvedApplicationsDir({}), "/home/test/.local/share/applications");
});

test("#3 valid absolute XDG_DATA_HOME respected (incl. spaces, one trailing slash, root)", async () => {
  assert.equal(await resolvedApplicationsDir({ XDG_DATA_HOME: "/data/xdg" }), "/data/xdg/applications");
  assert.equal(await resolvedApplicationsDir({ XDG_DATA_HOME: "/my data/xdg" }), "/my data/xdg/applications");
  assert.equal(await resolvedApplicationsDir({ XDG_DATA_HOME: "/data/xdg/" }), "/data/xdg/applications");
  assert.equal(await resolvedApplicationsDir({ XDG_DATA_HOME: "/" }), "/applications");
});

/* ---------------- #4 launcher discovery (keep-green cases) ---------------- */

async function runUninstall(buildCfg) {
  const env = buildScenario(buildCfg); assertLoaded(env);
  await uninstallItem(env).dispatch("command", {}); await flush();
  return env;
}
const GOOD = "Exec=/opt/zen/zen -taskbar-tab app-123\n";

test("#4 valid single matching launcher removed and window close scheduled", async () => {
  const env = await runUninstall({ ioChildren: [DIR + "/app.desktop"], ioFiles: { [DIR + "/app.desktop"]: GOOD } });
  assert.deepEqual(env.io.removedOk, [DIR + "/app.desktop"]);
  assert.equal(env.win._timers.filter(t => t.ms === 700).length, 1);
});

test("#4 empty file and missing/empty Exec skipped; valid match still removed", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/empty.desktop", DIR + "/noexec.desktop", DIR + "/emptyexec.desktop", DIR + "/app.desktop"],
    ioFiles: {
      [DIR + "/empty.desktop"]: "",
      [DIR + "/noexec.desktop"]: "[Desktop Entry]\nName=X\n",
      [DIR + "/emptyexec.desktop"]: "Exec=\n",
      [DIR + "/app.desktop"]: GOOD,
    },
  });
  assert.deepEqual(env.io.removedOk, [DIR + "/app.desktop"]);
});

test("#4 non-.desktop files are never read", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/notes.txt", DIR + "/app.desktop"],
    ioFiles: { [DIR + "/app.desktop"]: GOOD },
  });
  // Intent: notes.txt is never read. The matching .desktop may legitimately
  // be read twice (discovery + pre-deletion revalidation), so assert the set
  // of read paths rather than an exact read count.
  assert.ok(env.io.readCalls.length > 0);
  assert.ok(env.io.readCalls.every(p => p === DIR + "/app.desktop"),
    `unexpected reads: ${JSON.stringify(env.io.readCalls)}`);
  assert.equal(env.io.removedOk.length, 1);
});

test("#4 partial app-IDs do not match", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/a.desktop", DIR + "/b.desktop"],
    ioFiles: {
      [DIR + "/a.desktop"]: "Exec=/opt/zen/zen -taskbar-tab app-1234\n",
      [DIR + "/b.desktop"]: "Exec=/opt/zen/zen -taskbar-tab app-12\n",
    },
  });
  assert.equal(env.io.removedOk.length, 0);
  assert.ok(env.toasts().some(t => t.includes("Web app launcher not found")));
});

test("#4 multiple matching launchers all removed", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/a.desktop", DIR + "/b.desktop"],
    ioFiles: {
      [DIR + "/a.desktop"]: GOOD,
      [DIR + "/b.desktop"]: "Exec=/opt/zen/zen -taskbar-tab app-123 %U\n",
    },
  });
  assert.equal(env.io.removedOk.length, 2);
});

test("#4 quoted exe path with space and quoted appId matches", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: 'Exec="/opt/my zen/zen" -taskbar-tab "app-123"\n' },
  });
  assert.deepEqual(env.io.removedOk, [DIR + "/a.desktop"]);
});

test("#4 unterminated quote: malformed file safely unmatched (no abort toast)", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: 'Exec="/opt/zen/zen -taskbar-tab app-123\n' },
  });
  assert.equal(env.io.removedOk.length, 0);
  assert.ok(!env.toasts().some(t => t.includes("Couldn't remove")), env.toasts().join("/"));
});

test("#4 'Exec =' spacing matches; indented ' Exec=' safely ignored", async () => {
  const env1 = await runUninstall({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: "Exec =/opt/zen/zen -taskbar-tab app-123\n" },
  });
  assert.equal(env1.io.removedOk.length, 1);
  const env2 = await runUninstall({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: " Exec=/opt/zen/zen -taskbar-tab app-123\n" },
  });
  assert.equal(env2.io.removedOk.length, 0);
});

/* ---------------- #5 startup observers (keep-green cases) ---------------- */

async function triggerCrossOrigin(env) {
  const { ev } = await clickAnchor(env, { href: "https://other.example/x" }, {});
  return ev;
}

test("#5 startup notification for created window opens once and removes observer", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  assert.equal(env.obs.count(), 1);
  const outs = env.obs.notify(target); await flush();
  assertNoThrew(outs, "startup observer callback");
  assert.equal(env.obs.count(), 0);
  assert.deepEqual(target.openCalls, [{ url: "https://other.example/x", where: "tab" }]);
  assert.equal(target.focusCalls, 1);
});

test("#5 startup notification for OTHER window ignored; observer retained", async () => {
  const target = makePendingWindow(); const other = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  env.obs.notify(other); await flush();
  assert.equal(env.obs.count(), 1);
  assert.equal(target.openCalls.length, 0);
});

test("#5 late startup notification after target closed: no open attempt, observer removed", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  target.close(); // fires unload/close listeners (none registered by current code)
  env.obs.notify(target); await flush();
  assert.equal(env.obs.count(), 0);
  assert.equal(target.openCalls.length, 0);
});

test("#5 source unload before startup removes observer; late notify harmless", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  const errs = env.triggerUnload(); await flush();
  assert.deepEqual(errs, []);
  assert.equal(env.obs.count(), 0);
  env.obs.notify(target); await flush();
  assert.equal(target.openCalls.length, 0);
});

test("#5 already-finished new window opens immediately with no observer", async () => {
  const target = makePendingWindow({ finished: true });
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  assert.equal(env.obs.count(), 0);
  assert.equal(target.openCalls.length, 1);
});

test("#5 two rapid requests with distinct new windows each open once", async () => {
  const w1 = makePendingWindow(), w2 = makePendingWindow(); const wins = [w1, w2];
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => wins.shift() }); assertLoaded(env);
  await triggerCrossOrigin(env); await triggerCrossOrigin(env);
  assert.equal(env.obs.count(), 2);
  env.obs.notify(w1); env.obs.notify(w2); await flush();
  assert.equal(w1.openCalls.length, 1);
  assert.equal(w2.openCalls.length, 1);
  assert.equal(env.obs.count(), 0);
});

test("#5 duplicate startup notification opens only once", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await triggerCrossOrigin(env);
  env.obs.notify(target); env.obs.notify(target); await flush();
  assert.equal(target.openCalls.length, 1);
  assert.equal(env.obs.count(), 0);
});

test("#5 this-window delayed startup: notify installs headerbar; unload-before-startup cleans up", async () => {
  const env1 = buildScenario({ delayedStartupFinished: false }); assertLoaded(env1);
  assert.equal(env1.obs.count(), 1);
  env1.obs.notify(env1.win); await flush();
  assert.ok(env1.docObj._byId.get("zen-pwa-headerbar"));
  assert.equal(env1.obs.count(), 0);

  const env2 = buildScenario({ delayedStartupFinished: false }); assertLoaded(env2);
  const errs = env2.triggerUnload(); await flush();
  assert.deepEqual(errs, []);
  assert.equal(env2.obs.count(), 0);
});

/* ---------------- #1 auxclick handler logic (mock; delivery is REAL-ZEN R1) ---------------- */

test("#1 auxclick middle-click same-origin routed (handler logic)", async () => {
  const env = buildScenario({}); assertLoaded(env);
  assert.ok(env.contentDoc.listenerTypes().includes("auxclick"),
    `listenerTypes=${JSON.stringify(env.contentDoc.listenerTypes())}`);
  const anchor = makeAnchor({ href: "https://app.example/other" });
  const ev = makeEvent(anchor, { button: 1 });
  await env.contentDoc.dispatch("auxclick", ev); await flush();
  assert.equal(env.regularWindows[0].openCalls.length, 1);
  assert.equal(ev.prevented, true);
});

test("#1 click+auxclick same activation (same timeStamp) routed exactly once", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const anchor = makeAnchor({ href: "https://app.example/other" });
  const clickEv = makeEvent(anchor, { button: 1, timeStamp: 1234 });
  await env.contentDoc.dispatch("click", clickEv); await flush();
  const auxEv = makeEvent(anchor, { button: 1, timeStamp: 1234 });
  await env.contentDoc.dispatch("auxclick", auxEv); await flush();
  assert.equal(env.regularWindows[0].openCalls.length, 1);
  assert.equal(clickEv.prevented, true);
  assert.equal(auxEv.prevented, true, "duplicate activation event must suppress its own default");
});

/* ---------------- #3/#4/#5 incidental hardening (mock) ---------------- */

test("#3 Home dirsvc failure: valid XDG still resolves; fallback-needed case disables uninstall without load death", async () => {
  const env1 = buildScenario({ homeThrows: true, envMap: { XDG_DATA_HOME: "/data/xdg" } });
  assertLoaded(env1);
  await uninstallItem(env1).dispatch("command", {}); await flush();
  assert.equal(env1.io.getChildrenCalls[0], "/data/xdg/applications");

  const env2 = buildScenario({ homeThrows: true, envMap: {} });
  assertLoaded(env2);
  assert.equal(uninstallItem(env2).disabled, true);
});

test("#4 CRLF desktop file with appId as last Exec arg matches", async () => {
  const env = await runUninstall({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: "Exec=/opt/zen/zen -taskbar-tab app-123\r\n" },
  });
  assert.deepEqual(env.io.removedOk, [DIR + "/a.desktop"]);
});

test("#5/X-F gBrowserInit undefined: load survives via startup observer and installs on notify", async () => {
  const env = buildScenario({ gBrowserInitUndefined: true });
  assertLoaded(env);
  assert.equal(env.obs.count(), 1);
  env.obs.notify(env.win); await flush();
  assert.ok(env.docObj._byId.get("zen-pwa-headerbar"));
  assert.equal(env.obs.count(), 0);
});

/* ---------------- Cross-cutting (keep-green) ---------------- */

test("X-D corrupt/wrong-type app-override prefs do not break load", async () => {
  for (const [name, val] of [
    ["corrupt JSON", "{bad json"],
    ["number JSON", "42"],
    ["array JSON", "[]"],
    ["nested array value", '{"https://app.example": []}'],
    ["nested string value", '{"https://app.example": "x"}'],
  ]) {
    const env = buildScenario({ prefStore: { "userChrome.zenPwa.appOverrides": val } });
    assertLoaded(env);
    assert.ok(env.docObj._byId.get("zen-pwa-headerbar"), name);
  }
});

test("X-A repeated taskbartab remove/re-add cycles keep exactly one handler/menu item", async () => {
  const env = buildScenario({}); assertLoaded(env);
  const snap = () => ({
    contentClickHandlers: env.contentDoc.handlerCount("click"),
    windowPageshow: env.win.listenerCount("pageshow"),
    contextMenuItems: env.docObj._byId.get("contentAreaContextMenu")
      .children.filter(c => c.id === "zen-pwa-open-in-browser-window" && !c._removed).length,
  });
  assert.deepEqual([snap().contentClickHandlers, snap().windowPageshow, snap().contextMenuItems], [1, 1, 1]);
  for (let cycle = 0; cycle < 3; cycle++) {
    env.root.removeAttribute("taskbartab"); env.rootObserver().cb();
    env.root.setAttribute("taskbartab", "app-123"); env.rootObserver().cb();
    assert.deepEqual(
      [snap().contentClickHandlers, snap().windowPageshow, snap().contextMenuItems],
      [1, 1, 1], `cycle ${cycle + 1}`);
  }
});
