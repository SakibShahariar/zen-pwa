"use strict";
// P0 regression tests for issues #1-#5 (see docs/testing/test-coverage-audit.md §5 C-list, §6 P0).
// EXPECTED RED against current zen-pwa.uc.js: each test encodes the expected-correct
// behavior from the issue acceptance criteria and FAILS on the code as audited.
// They must turn green only when the corresponding fix lands — do not weaken
// assertions to make them pass. Mock-harness only (fake globals), not real-Zen proof.
//
// Recorded policy decisions (audit §10.1, applied in the correction pass):
// - No-swallow (#1): when routing to a regular window cannot complete, the click
//   must NOT be prevented (issue #1: avoid "suppressing browser behavior when
//   routing cannot be completed") and the handler must not throw. Hence
//   prevented === false below is a decided policy, not an arbitrary pin.
// - Deletion (#4): sequential filesystem deletion is NOT atomic. Candidates are
//   revalidated before the first delete; deletion-time failures are isolated
//   per file (remaining candidates still attempted), reported per file in the
//   user-visible toast, and window-close happens only on complete success.
// - Teardown uninstall (#4/X-C): completing an already-confirmed deletion after
//   taskbartab-attr removal is NOT asserted either way; the requirement pinned
//   here is only that window.close() is never scheduled on a window that is no
//   longer the intended Taskbar Tab window.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  buildScenario, deferred, flush, assertNoThrew,
  FakeContentDoc, makePendingWindow,
  manifestItem, uninstallItem, clickAnchor,
} = require("./harness");

function assertLoaded(env) {
  assert.equal(env.loadError, null, `script should load without throwing:\n${env.loadError}`);
}
const DIR = "/home/test/.local/share/applications";
const GOOD = "Exec=/opt/zen/zen -taskbar-tab app-123\n";

/* ---------------- #1 modified clicks must route (currently FAIL: C1) ---------------- */

const modifiedCases = [
  ["Ctrl+click same-origin", { href: "https://app.example/other" }, { ctrlKey: true }],
  ["Meta+click same-origin", { href: "https://app.example/other" }, { metaKey: true }],
  ["Shift+click same-origin", { href: "https://app.example/other" }, { shiftKey: true }],
  ["Alt+click same-origin", { href: "https://app.example/other" }, { altKey: true }],
  ["middle-click (button=1) same-origin via click event", { href: "https://app.example/other" }, { button: 1 }],
  ["target=_self Ctrl+click same-origin", { href: "https://app.example/other", target: "_self" }, { ctrlKey: true }],
];
for (const [name, anchorOpts, evOpts] of modifiedCases) {
  test(`#1 P0 ${name} routes to regular window`, async () => {
    const env = buildScenario({}); assertLoaded(env);
    const { ev } = await clickAnchor(env, anchorOpts, evOpts);
    assert.equal(env.regularWindows[0].openCalls.length, 1,
      `${name}: expected exactly one routed open, got ${JSON.stringify(env.regularWindows[0].openCalls)}`);
    assert.equal(ev.prevented, true, `${name}: routed click must prevent default`);
  });
}

/* ---------------- #1/#5 routing failure must not swallow click (C2) ---------------- */

test("#1 P0 cross-origin click with no regular window and OpenBrowserWindow undefined is not swallowed", async () => {
  const env = buildScenario({ regularWindows: [] }); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.equal(ev.prevented, false,
    "click was prevented but no window could be created (silently swallowed)");
});

test("#1 P0 cross-origin click when OpenBrowserWindow() returns null is not swallowed", async () => {
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => null }); assertLoaded(env);
  const { ev } = await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.equal(ev.prevented, false);
  assert.equal(env.obs.count(), 0);
});

test("#1 P0 cross-origin click when OpenBrowserWindow() throws is contained, not swallowed", async () => {
  const env = buildScenario({
    regularWindows: [],
    openBrowserWindowFactory: () => { throw new Error("OpenBrowserWindow failed (mock)"); },
  }); assertLoaded(env);
  const { ev, outs } = await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.ok(!JSON.stringify(outs).includes("__threw"), `handler threw: ${JSON.stringify(outs)}`);
  assert.equal(ev.prevented, false);
});

/* ---------------- #2 stale manifest results after navigation (C3/C4) ---------------- */

async function startCheck(env) {
  const item = manifestItem(env);
  const p = item.dispatch("command", {});
  await flush();
  return { item, p };
}
const COMPLETE = { ok: true, status: 200, json: async () => ({ name: "Old", start_url: "/", icons: [{ src: "/i" }], display: "standalone" }) };

test("#2 P0 stale SUCCESS after same-browser navigation does not overwrite status", async () => {
  const d1 = deferred();
  const env = buildScenario({ contentDoc: new FakeContentDoc({ fetchImpl: () => d1.promise }) }); assertLoaded(env);
  const { item, p } = await startCheck(env);
  env.browserObj.contentDocument = new FakeContentDoc({}); // navigation, same browser, no new check
  d1.resolve(COMPLETE); await p; await flush();
  assert.equal(item.getAttribute("label"), "Checking manifest…",
    "stale success from previous document must leave the new document's check untouched");
});

test("#2 P0 stale FAILED response after same-browser navigation does not overwrite status", async () => {
  const d1 = deferred();
  const env = buildScenario({ contentDoc: new FakeContentDoc({ fetchImpl: () => d1.promise }) }); assertLoaded(env);
  const { item, p } = await startCheck(env);
  env.browserObj.contentDocument = new FakeContentDoc({});
  d1.reject(new Error("stale fetch failed")); await p; await flush();
  assert.equal(item.getAttribute("label"), "Checking manifest…");
});

test("#2 P0 stale FAILED response after selected-browser switch does not overwrite status", async () => {
  const d1 = deferred();
  const env = buildScenario({ contentDoc: new FakeContentDoc({ fetchImpl: () => d1.promise }) }); assertLoaded(env);
  const { item, p } = await startCheck(env);
  env.gBrowser.selectedBrowser = { ...env.browserObj, contentDocument: new FakeContentDoc({}) };
  d1.reject(new Error("stale browser fetch failed")); await p; await flush();
  assert.equal(item.getAttribute("label"), "Checking manifest…");
});

/* ---------------- #3 XDG normalization (C5) ---------------- */

async function resolvedDir(envMap) {
  const env = buildScenario({ envMap, homePath: "/home/test" }); assertLoaded(env);
  await uninstallItem(env).dispatch("command", {}); await flush();
  return env.io.getChildrenCalls[0];
}
const FALLBACK = "/home/test/.local/share/applications";

test("#3 P0 empty XDG_DATA_HOME uses $HOME/.local/share fallback", async () => {
  assert.equal(await resolvedDir({ XDG_DATA_HOME: "" }), FALLBACK);
});

test("#3 P0 relative XDG_DATA_HOME uses fallback (XDG spec: relative is invalid)", async () => {
  assert.equal(await resolvedDir({ XDG_DATA_HOME: "relative/data" }), FALLBACK);
});

test("#3 P0 whitespace-only XDG_DATA_HOME uses fallback", async () => {
  assert.equal(await resolvedDir({ XDG_DATA_HOME: "   " }), FALLBACK);
});

test("#3 P0 tilde XDG_DATA_HOME is not used literally (fallback expected)", async () => {
  assert.equal(await resolvedDir({ XDG_DATA_HOME: "~/.local/share" }), FALLBACK);
});

/* ---------------- #4 launcher discovery resilience (C8/C9/C14) ---------------- */

async function runUninstallP0(buildCfg) {
  const env = buildScenario(buildCfg); assertLoaded(env);
  await uninstallItem(env).dispatch("command", {}); await flush();
  return env;
}

test("#4 P0 unreadable file BEFORE valid match does not prevent discovery/removal", async () => {
  const env = await runUninstallP0({
    ioChildren: [DIR + "/bad.desktop", DIR + "/app.desktop"],
    ioFiles: { [DIR + "/bad.desktop"]: { readError: "Permission denied (mock)" }, [DIR + "/app.desktop"]: GOOD },
  });
  assert.ok(env.io.removedOk.includes(DIR + "/app.desktop"),
    `valid match not removed; reads=${JSON.stringify(env.io.readCalls)} removed=${JSON.stringify(env.io.removedOk)}`);
  const report = [...env.toasts(), ...env.logs].join("\n");
  assert.ok(report.includes("bad.desktop"),
    `per-file error for the unreadable candidate must be reported; got toasts=${JSON.stringify(env.toasts())} logs=${JSON.stringify(env.logs)}`);
  assert.ok(env.toasts().some(t => t.includes("Web app uninstalled")));
  assert.equal(env.win._timers.filter(t => t.ms === 700).length, 1);
});

test("#4 P0 unreadable file AFTER valid matches does not prevent their removal", async () => {
  const env = await runUninstallP0({
    ioChildren: [DIR + "/app.desktop", DIR + "/bad.desktop", DIR + "/app2.desktop"],
    ioFiles: {
      [DIR + "/app.desktop"]: GOOD,
      [DIR + "/bad.desktop"]: { readError: "EISDIR (mock)" },
      [DIR + "/app2.desktop"]: "Exec=/opt/zen/zen -taskbar-tab app-123 %U\n",
    },
  });
  assert.equal(env.io.removedOk.length, 2,
    `expected both valid matches removed, got ${JSON.stringify(env.io.removedOk)}`);
  const report = [...env.toasts(), ...env.logs].join("\n");
  assert.ok(report.includes("bad.desktop"),
    `per-file error for the unreadable candidate must be reported; got toasts=${JSON.stringify(env.toasts())} logs=${JSON.stringify(env.logs)}`);
  assert.equal(env.win._timers.filter(t => t.ms === 700).length, 1);
});

test("#4 P0 duplicate candidate paths are deduplicated (single removal attempt)", async () => {
  const env = await runUninstallP0({
    ioChildren: [DIR + "/a.desktop", DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: GOOD },
    ioRemovePlan: { [DIR + "/a.desktop"]: ["ok", "fail"] },
  });
  assert.deepEqual(env.io.removeCalls, [DIR + "/a.desktop"]);
  assert.deepEqual(env.io.removedOk, [DIR + "/a.desktop"]);
});

test("#4 P0 candidates revalidated before first deletion (stale candidate not deleted)", async () => {
  // Discovery reads in order a, b, then the trailing non-matching c. Park the
  // c read (after a and b matches are collected, before any deletion), then
  // change a.desktop on "disk" so it no longer matches. A validate-before-
  // delete implementation re-reads candidates and must not delete a.
  let releaseC;
  const gate = new Promise(r => { releaseC = r; });
  let parked = false;
  const env = buildScenario({
    ioChildren: [DIR + "/a.desktop", DIR + "/b.desktop", DIR + "/c.desktop"],
    ioFiles: {
      [DIR + "/a.desktop"]: GOOD,
      [DIR + "/b.desktop"]: GOOD,
      [DIR + "/c.desktop"]: "Exec=/bin/true unrelated\n",
    },
  }); assertLoaded(env);
  const origRead = env.io.readUTF8.bind(env.io);
  env.io.readUTF8 = async (p) => {
    if (p.endsWith("/c.desktop")) { parked = true; await gate; }
    return origRead(p);
  };
  const p = uninstallItem(env).dispatch("command", {});
  for (let i = 0; i < 50 && !parked; i++) await flush();
  assert.ok(parked, "test setup: discovery should park at the gated c.desktop read");
  env.io.files[DIR + "/a.desktop"] = "Exec=/bin/false changed-after-discovery\n";
  releaseC();
  await p; await flush();
  assert.deepEqual(env.io.removedOk, [DIR + "/b.desktop"],
    "candidate changed after discovery must be revalidated, not deleted from stale match");
});

test("#4 P0 deletion-time failure: remaining candidates still handled, no window close", async () => {
  // Sequential deletion is NOT atomic (policy recorded in file header): a is
  // removed, b fails at remove() time, c must still be attempted and removed.
  const env = await runUninstallP0({
    ioChildren: [DIR + "/a.desktop", DIR + "/b.desktop", DIR + "/c.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: GOOD, [DIR + "/b.desktop"]: GOOD, [DIR + "/c.desktop"]: GOOD },
    ioRemovePlan: { [DIR + "/b.desktop"]: ["fail"] },
  });
  assert.deepEqual(env.io.removedOk, [DIR + "/a.desktop", DIR + "/c.desktop"],
    "deletion-time failure on b must not prevent handling of remaining candidate c");
  assert.equal(env.win._timers.filter(t => t.ms === 700).length, 0,
    "window must stay open when deletion did not fully succeed");
});

test("#4 P0 deletion-time failure is reported per file in the user-visible toast", async () => {
  const env = await runUninstallP0({
    ioChildren: [DIR + "/a.desktop", DIR + "/b.desktop", DIR + "/c.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: GOOD, [DIR + "/b.desktop"]: GOOD, [DIR + "/c.desktop"]: GOOD },
    ioRemovePlan: { [DIR + "/b.desktop"]: ["fail"] },
  });
  const toasts = env.toasts().join("\n");
  assert.ok(toasts.includes("b.desktop"),
    `user-visible report must name the failed file; got toasts=${JSON.stringify(env.toasts())}`);
});

test("#4/X-C P0 teardown mid-discovery schedules no window.close() on the former Taskbar Tab window", async () => {
  // Policy (file header): whether an already-confirmed deletion completes
  // after attr-removal teardown is deliberately NOT asserted here. The
  // lifecycle requirement pinned is only: never schedule close() on a window
  // that is no longer the intended Taskbar Tab window.
  let releaseRead;
  const gate = new Promise(r => { releaseRead = r; });
  const env = buildScenario({
    ioChildren: [DIR + "/a.desktop"],
    ioFiles: { [DIR + "/a.desktop"]: GOOD },
  }); assertLoaded(env);
  const origRead = env.io.readUTF8.bind(env.io);
  env.io.readUTF8 = async (p) => { await gate; return origRead(p); };
  const item = uninstallItem(env);
  const p = item.dispatch("command", {});
  await flush(); // parked inside discovery
  env.root.removeAttribute("taskbartab");
  env.rootObserver().cb(); // teardown (removeHeaderbar)
  assert.equal(env.root.hasAttribute("taskbartab"), false);
  releaseRead();
  const outs = await p; await flush();
  assertNoThrew(outs, "uninstall after teardown");
  assert.equal(env.win._timers.filter(t => t.ms === 700).length, 0,
    "window.close() scheduled on former Taskbar Tab window after teardown");
});

/* ---------------- #5 startup observer bounded lifecycle (C11) ---------------- */

test("#5 P0 target window closes before startup: observer removed on close (no timeout involved)", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.equal(env.obs.count(), 1);
  target.close(); // fires unload/close listeners on the target; timers NOT fired
  await flush();
  assert.equal(env.obs.count(), 0,
    "observer leaked after target closed pre-startup (source window still alive)");
});

test("#5 P0 startup never arrives: observer lifecycle is bounded (timeout)", async () => {
  const target = makePendingWindow();
  const env = buildScenario({ regularWindows: [], openBrowserWindowFactory: () => target }); assertLoaded(env);
  await clickAnchor(env, { href: "https://other.example/x" }, {});
  assert.equal(env.obs.count(), 1);
  for (const t of [...env.win._timers]) t.fn(); // advance all scheduled fake timers
  await flush();
  assert.equal(env.obs.count(), 0,
    "no timeout/bound on startup observer; it can leak indefinitely");
});
