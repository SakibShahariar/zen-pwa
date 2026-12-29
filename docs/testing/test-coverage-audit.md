# Test Coverage Audit — zen-pwa Issues #1–#5

- **Repo:** `SakibShahariar/zen-pwa` at commit `157a6020ae3174b4e180f53a99f7d5a740a7865c` (`docs: remove Helium references`, 2026-12-07), branch `main` tracking `origin/main`, working tree clean before this audit.
- **Audit date:** 2026-12-25 (UTC).
- **Issues audited:** #1 Route modified link clicks from Taskbar Tabs consistently · #2 Prevent stale Web App Manifest checks from updating after navigation · #3 Normalize XDG_DATA_HOME before locating Taskbar Tab launchers · #4 Make launcher discovery resilient to unreadable or malformed desktop files · #5 Harden regular-window startup observer lifecycle. All five were fetched live with `gh issue view` (all OPEN, label `bug`, no comments) and checked line-by-line against the code below; issue text was **not** taken as proof of a bug.
- **Boundaries honored:** no production source modified, no fixes implemented, no dependencies installed/removed, nothing committed or pushed, no GitHub issue modified. The only repo file changed by this audit is this document. A throwaway mock harness used for evidence lives outside the repo (see §3) and is **not** a committed test suite.
- **PASS/FAIL/NOT TESTED meaning in this document:** PASS = current code behaved correctly for that scenario in the scenario runner cited (manual checklist item exists, or mock-harness scenario); FAIL = observed behavior deviated from the expected-correct behavior; NOT TESTED = no evidence was gathered (no manual item and no runnable scenario). A mock PASS is never claimed as proof of real Zen behavior.

---

## 1. Phase 1 — Existing test infrastructure (verified)

### 1.1 Repository inventory (at audit start — superseded by §10 for test infrastructure)

Tracked files (8): `AGENTS.md`, `CHANGELOG.md`, `LICENSE`, `README.md`, `TESTING.md`, `style.css`, `theme.json`, `zen-pwa.uc.js`. Nothing else.

| Infrastructure element | Present? | Evidence |
|---|---|---|
| Automated test files (`test/`, `tests/`, `*.test.*`, `*.spec.*`) | **No** | `git ls-files` lists only the 8 files above; `find . -path ./.git -prune -o -type f -print` shows no test files |
| Test runner / `package.json` / test script | **No** | `cat package.json` → `No such file or directory`; `npm test` → `ENOENT ... Could not read package.json` (see Appendix A) |
| CI configuration (`.github/`, GitLab/Jenkins/Azure) | **No** | `ls: cannot access '.github'`; no CI files in tree |
| Mocks / fixtures | **No** | none in tree |
| Lint / typecheck config | **No** | no config files; only `node --check` (run by this audit) validates syntax |
| Manual test checklist | **Yes** | `TESTING.md`, 30 unchecked boxes (`grep -c '^- \[ \]' TESTING.md` → `30`) |
| Syntax / manifest sanity | (audit-run) | `node --check zen-pwa.uc.js` → OK (Node v24.22.3); `python3 -m json.tool theme.json` → OK, `version: 0.12.18` |

**Conclusion: there is currently no automated test execution path at all.** The only "test suite" is the manual checklist in `TESTING.md`, executed by a human in a real Zen window. Any automated regression test for #1–#5 requires new test infrastructure (approval gate — see §8).

### 1.2 Code architecture relevant to testability

- Single production script `zen-pwa.uc.js` (1097 lines): one IIFE (`zen-pwa.uc.js:7-1097`), `"use strict"`, **no exports, no module boundary**. All state is closure-private (`:17-49`, `newWindowObservers` at `:67`).
- It depends entirely on host globals injected by Zen/Sine: `document`, `window`, `Services` (`prefs`, `prompt`, `wm`, `obs`, `env`, `dirsvc`, `appinfo`, `io`), `Ci`, `Cc`, `IOUtils`, `gBrowser`, `gBrowserInit`, `OpenBrowserWindow`, `MutationObserver` (69 matches for these patterns; e.g. `Services.obs.addObserver` `:215`, `IOUtils.getChildren` `:421`, `gBrowserInit.delayedStartupFinished` `:1091`).
- Internal functions named by the issues (`handleExternalLinkClick` `:222`, `updatePWAStatus` `:448`, `findTaskbarLauncher` `:366`, `desktopExecArguments` `:377`, `uninstallWebApp` `:405`, `openURLInRegularWindow` `:182`) are **not reachable from outside the IIFE**. Automated tests therefore cannot import them; they must either (a) drive the script black-box through mocked globals/DOM, or (b) require a production refactor to export/extract functions (**out of scope / needs separate approval**), or (c) assert on source text (brittle implementation-detail assertions; not used in this audit).
- `theme.json:13-20` registers the script for `chrome://browser/content/browser.xhtml` only. There is no supported plain-Node/Firefox-content loading path.

### 1.3 Existing manual coverage mapped to the five issues

From `TESTING.md` (line numbers are file lines):

| Issue | Manual items that touch it | What they cover | What is missing manually |
|---|---|---|---|
| #1 modified clicks | `:35` same-origin stays, `:36` external opens regular, `:37` `target="_blank"`, `:38` downloads normal | Plain unmodified click routing only | Ctrl/Meta/Shift/Alt/middle/auxclick (all), `_self`+modifier, `mailto:`/`javascript:`, propagation/duplicate, no-window fallback, detached/missing anchor |
| #2 manifest lifecycle | `:21` manifest status labels | Current-document outcomes (detected/incomplete/not found/not a web page/unreadable) | Slow/stale responses, navigation mid-flight, overlapping checks, browser switch, document replacement, teardown |
| #3 XDG_DATA_HOME | `:20` uninstall removes matching launcher (happy path, default environment implied) | One happy-path uninstall in the tester's real environment | Unset/empty/relative/whitespace/tilde/spaces/trailing-slash/nonexistent/unreadable variants, fallback correctness |
| #4 launcher discovery | `:20` "removes only the matching desktop launcher" | Happy path with well-formed files | Unreadable/malformed/empty files, duplicates, Exec quoting, CRLF, partial deletion, disappearance, symlinks |
| #5 startup observers | `:32` context action creates a regular window when none exists (happy path) | Successful creation only | Close-before-startup, timeout/never-arrives, cleanup on failure, duplicates, late notifications, source unload |

Cross-issue manual items: `:39` multiple Taskbar Tab windows each get one menu item (partial X-B), `:26` ordinary windows unchanged, `:11` narrow-width headerbar, `:13-17` keyboard/loading behaviors (manual only).

### 1.4 Environments

- README compatibility table (`README.md:34`): Linux (GNOME), Zen 1.25.1b, Sine 2.3.4.1c, tested 2026-12-07. macOS "Not supported", Windows "Untested".
- This machine has `zen-browser` = Mozilla Zen 1.28b (`/opt/zen`, BuildID 20261222114315) and Firefox 162.0.2 available, but **no real-Zen run was performed in this audit** (no profile/Sine setup was created or modified). Every behavior that depends on Gecko/Zen delivery semantics is therefore marked NOT TESTED (real Zen) below, even where the mock harness produced a result.

---

## 2. Implementation verification per issue (code inspection)

### #1 — `handleExternalLinkClick` (`zen-pwa.uc.js:222-253`), `installExternalLinkHandler` (`:255-263`)

Verified logic:

1. Guards: returns if not Taskbar Tab, `event.defaultPrevented`, or `event.button > 1` (`:223`). Right-click is left alone.
2. Modified-click detection exists but is **inert**: `if (event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) { // comment only }` (`:224-225`). No variable records "modified".
3. Routing decision uses only `opensNewContext` (`anchor.target` non-empty and ≠ `_self`, case-insensitive, `:245`) and `isExternal` (origin ≠ app origin, `:246-247`). A modified click on a same-origin `_self`/no-target link therefore returns at `:247` **unprevented** — the browser default happens instead of routing to a regular window (what that default is per modifier/Zen prefs — new tab in the Taskbar Tab window, new window, etc. — is unverified, R1). **Confirmed by inspection and by mock harness (8 FAILs, §4).**
4. Only a `click` listener (capture) is registered (`:262`); there is no `auxclick` listener anywhere (`grep auxclick zen-pwa.uc.js` → no matches). Whether Zen/Gecko delivers middle-click additionally/alternatively as `auxclick` is **unverified** — needs a real Zen build (§7 R1). The mock auxclick FAIL proves only "no auxclick handler is registered", not real-Zen delivery.
5. Already-correct behaviors (verified): download anchors return before any `preventDefault` (`:233`); non-HTTP(S) schemes return (`:243`); already-prevented events untouched (`:223`); routed clicks call `preventDefault` + `stopPropagation` + `stopImmediatePropagation` and open exactly once (`:249-252`); nested targets resolved via `composedPath()` with `closest("a[href]")` fallback (`:230-232`).
6. Swallowed-click defect: `preventDefault()` is called **before** `openURLInRegularWindow()` (`:249-252`), and that function silently returns when no regular window exists and `OpenBrowserWindow` is missing/returns null/throws (`:192-194`). Result: click prevented, nothing opens, no fallback, no toast. Mock-confirmed for undefined/null/throwing factory.
7. `appOrigin` is derived from the cached first-page identity (`getAppIdentity()` `:87-99`, cached forever in `appIdentity`), not from the current page. After in-app landing on a different origin (redirect/back-forward), "external" is judged against the original app origin. Whether that is intended is a product decision (§5 H-list).
8. Alt-click note: browsers differ on Alt+click defaults (access-key/download semantics); routing expectation for Alt comes from issue #1 acceptance criteria, but the observable Zen default is NOT TESTED.

### #2 — `updatePWAStatus` (`:448-505`)

Verified logic:

1. Token: `const token = ++pwaCheckToken` (`:449`); captured `browser` and `doc` (`:450-451`) are used only to start the fetch (`doc.defaultView.fetch(manifestLink.href, {credentials:"same-origin", cache:"no-cache"})`, `:470-473` — mock-verified fetch args).
2. **Success path** rechecks only `token !== pwaCheckToken || browser !== gBrowser?.selectedBrowser` (`:476`). Same-browser navigation (document replaced, token unchanged, browser object unchanged) passes both checks → stale success overwrites the new page's status. **Confirmed (mock FAIL).**
3. **Error path** rechecks only the token (`:500`) — not even the browser. Stale failures after same-browser navigation *and* after browser switch both overwrite. **Confirmed (mock FAIL ×2).**
4. No document identity / navigation generation is captured anywhere (no `AbortController` in file; `doc` is never re-compared). SPA same-document URL change mid-flight also applies the stale result in the mock — whether that counts as "stale" is ambiguous (document-identity definition) → hypothesis, needs a maintainer decision (§5).
5. Already-correct behaviors (verified): overlapping checks supersede correctly via token (mock PASS); teardown via `removeHeaderbar()` increments the token (`:944`) before nulling the menu item (`:979`), so in-flight results are dropped without touching null (mock PASS); current-document outcomes detected/incomplete/not found/not-a-web-page/unreadable incl. HTTP error and malformed JSON (mock PASS ×6, matching `TESTING.md:21`).
6. Minor observable consequence of the success-path early return: the item stays `disabled=true` with label `Checking manifest…` (`:453-454` are never undone on that path) until the next successful check.

### #3 — `findTaskbarLauncher` (`:366-375`)

Verified logic:

1. `home` is fetched **unconditionally** (`Services.dirsvc.get("Home", …)` `:369`) even when `XDG_DATA_HOME` is set and valid; no try/catch. If it throws, `findTaskbarLauncher()` throws into `createToolsButton` (`:726`) / `updateToolsMenu` (`:595`) — i.e. during headerbar creation / menu popup. **Confirmed (mock: load failure even with valid XDG).**
2. Fallback is chosen only on `!Services.env.exists(...)` (`:370-372`). Empty string → `"" + "/applications"` = `"/applications"` (the issue's claim arithmetically exact). Relative → relative path resolved against the process cwd downstream; whitespace-only → `"   /applications"`; tilde → literal `~/…/applications`. **Confirmed in mock** (mock assumes `exists()` is true for a set-but-empty var; real `Services.env.exists` semantics for empty values are NOT TESTED in Zen — §7 R2. The XDG Base Directory spec treats empty/relative values as invalid → fallback is the expected-correct behavior used in §4.)
3. Multiple trailing slashes produce `//` inside the path (`:373` strips one `/`): functionally equivalent on Linux, not normalized — minor, classified PASS-functional in §4.
4. No existence/readability validation: a nonexistent applications dir still yields a launcher object and an **enabled** Uninstall item (`disabled = !findTaskbarLauncher()`, `:595/:726`); failure surfaces only later as a generic toast (`:442-444`). Paths with spaces work correctly (mock PASS).
5. OS gate: non-Linux or missing `taskbartab` attr → `null` (`:368`), then Uninstall shows "supported on Linux only" (`:408`) — correct-by-inspection, manual-only evidence (`TESTING.md:20` is Linux).

### #4 — `uninstallWebApp` (`:405-446`), `desktopExecArguments` (`:377-403`)

Verified logic:

1. Discovery reads **every** `.desktop` file sequentially (`:421-434`); `await IOUtils.readUTF8(path)` (`:425`) has no per-file try/catch. One unreadable/missing/is-a-directory/invalid-UTF8(?) file rejects the whole loop into the outer catch (`:442-445`): **zero deletions, generic toast, even if matches were already collected**. **Confirmed (mock FAIL ×2: bad-before-good and bad-after-good).** Empty files and missing/empty `Exec=` do *not* abort (`continue` paths `:428`, mock PASS) — "malformed content" only aborts when the read itself fails or content handling throws.
2. Discovery *does* complete before any deletion (deletion loop is separate, `:439`), so "deletes while scanning" is **refuted**. However there is **no revalidation** between discovery and deletion (candidates are path strings collected earlier; content can change/disappear in between — TOCTOU by inspection, timing NOT TESTED), and deletion is not failure-atomic: on the first `IOUtils.remove` failure the loop aborts with earlier files already gone and a generic toast that names no file (`:439-445`). **Confirmed partial-deletion + duplicate-candidate double-remove (mock FAIL ×2).**
3. Matching is exact-token only: `args.indexOf("-taskbar-tab")` first occurrence, next arg `=== appId` (`:430-431`). Partial app-IDs correctly do not match (mock PASS). Consequences: (a) second `-taskbar-tab` token with the correct id is missed if the first has a wrong id (mock FAIL); (b) **argv[0]/executable identity is never checked** — any `.desktop` whose Exec contains `-taskbar-tab <appId>` (even another program's) is deleted (mock observed). Whether (b) violates intended behavior is a maintainer decision — issue #4's literal acceptance wording ("Exec arguments match the app ID") arguably permits it; safe-deletion prudence argues against. Classified hypothesis/risk, not confirmed defect (§5).
4. Parser (`desktopExecArguments`): splits on space/tab outside quotes; backslash escapes only inside quotes; single and double quotes treated symmetrically; unterminated quote swallows the rest into one arg (safely unmatched, mock PASS); empty args dropped (`if (value)`). Exec-line selection: first line starting `Exec=` or `Exec =`, split on `\n` only (`:426-427`) — CRLF leaves `\r` attached to a trailing appId (mock FAIL); indented ` Exec=` ignored (mock PASS-safe); `Exec =` with spaces works (mock PASS); escaped space in exe path splits argv[0] but leaves the `-taskbar-tab <id>` tokens intact (mock PASS — matching unaffected unless the id itself needs escaping).
5. `.desktop` suffix check is case-sensitive `endsWith(".desktop")` (`:424`); non-desktop files are never read (mock PASS). Symlink behavior of `IOUtils.readUTF8`/`remove` (follow vs unlink-symlink) is **NOT TESTED** — the mock cannot prove Gecko semantics (§7 R4).
6. Cross-cutting (found in audit, not in issue #4 text): the async discovery has **no teardown check** — if the Taskbar Tab attr is removed mid-loop, deletion still proceeds and `window.setTimeout(() => window.close(), 700)` (`:441`) is scheduled on the former Taskbar Tab window. **Confirmed (mock FAIL, §4 X-C).**

### #5 — `openURLInRegularWindow` (`:182-216`), `newWindowObservers` (`:67`), `destroy` (`:1055-1073`)

Verified logic:

1. Existing ready regular window → immediate `openTrustedLinkIn` (`:185-190`, mock PASS via #1 cases).
2. New-window path: `OpenBrowserWindow()` (`:193`); if `gBrowserInit.delayedStartupFinished` → immediate open, no observer (`:202-205`, mock PASS). Otherwise a closure observer is added to the Set **before** `Services.obs.addObserver` (`:214-215`) and removed only on matching-subject notification (`:208-211`) or source-window `destroy()` (`:1064-1067`).
3. **No timeout and no target-close handling exists** (no timer, no close/unload listener on the new window anywhere in the file). Target closes before startup, or startup simply never fires → observer stays registered in both the Set and `Services.obs` for as long as the source Taskbar Tab window lives. **Confirmed (mock FAIL ×2).** A late matching notification (if one ever arrived) is handled safely: observer removed first, `openPage` rechecks `newWindow.closed` (`:197`, mock PASS).
4. Source unload cleanup works in the happy path (mock PASS), but `destroy()` removes observers in an unguarded loop (`:1064-1066`): first `removeObserver` throw aborts the loop, `newWindowObservers.clear()`, `rootObserver.disconnect()` and the rest of teardown never run. Same shape at `:1059-1062` for this window's own `startupObserver`. **Confirmed (mock FAIL).** Symmetrically, `addObserver` throwing (`:215`) propagates through the click handler (already `preventDefault`ed, §2 #1.6) and leaves the closure orphaned in the Set until `destroy()` (mock FAIL). `openTrustedLinkIn` throwing at notify time propagates through the observer service (observer already removed, so no leak, but uncontained) (mock FAIL).
5. Duplicate notifications are safe *given* `removeObserver` works (first fire removes; mock PASS). Repeated rapid requests creating **distinct** windows each open once (mock PASS). Repeated requests where the factory returns the **same** incipient window open twice — but whether Zen's `Services.wm` enumerator would surface that incipient window to `findRegularWindow` (which requires `candidate.gBrowser`, `:174`) on the second request is **unverified** → hypothesis (§5 H5-3, §7 R3).
6. This-window startup observer (`onDelayedStartup` `:1075-1080`, registration `:1091-1096`) is a separate path: mock PASS for notify-then-install and unload-before-startup. Its registration at `:1095` is unguarded (throw → IIFE dies, see X-F) and `gBrowserInit` itself is dereferenced unguarded at `:1091` (mock FAIL X-F).
7. `removeHeaderbar()` (`:938-981`) does not touch `newWindowObservers`: pending observers survive `taskbartab` attr removal and can still fire from a no-longer-Taskbar-Tab source window (only full `destroy()` clears them). Confirmed by inspection; no dedicated mock scenario (grouped with X-A in §4/§5).

---

## 3. Methods for mock evidence

A scratch harness was written **outside the repo** at `/tmp/opencode/zen-pwa-audit/audit-run.js` (Node v24 builtins only — `node:vm`, `node:assert`-style manual checks; no packages installed). It loads the unmodified `zen-pwa.uc.js` into a fresh VM context per scenario with fake `document`/`window` (XUL elements, recorded listeners, captured fake timers), fake `Services` (configurable `env`, `prefs`, fault-injectable `obs`, window enumerator), fake `IOUtils` (in-memory `.desktop` fixtures, per-path remove plans), deferred promises for fetch/read gates (no wall-clock sleeps), and drives the script black-box via its real registered handlers (content-document `click`, menuitem `command`, `Services.obs.notify`, root `MutationObserver` callback, window unload). Raw output: `/tmp/opencode/zen-pwa-audit/results.txt` + `results.json` (96 scenarios).

**Limits (read before citing):** fake DOM dedup semantics mimic the DOM spec but are not Gecko/XUL; `Services.env.exists("")`, `IOUtils` symlink/UTF-8 behavior, observer-service throw conditions, `auxclick` delivery, and window-enumerator visibility of incipient windows are *assumed* by the fakes and marked NOT TESTED (real Zen) where they matter. Mock PASS/FAIL therefore proves code-path logic, not Zen behavior.

Headline counts (mock only): **96 scenarios — 58 PASS, 38 FAIL** vs expected-correct behavior. Per issue: #1 16 PASS / 8 FAIL (incl. supp), #2 9/4 (supp SPA case is definition-ambiguous), #3 6/7, #4 12/6, #5 7/8, cross-cutting 8/5. Appendix A reproduces the run command.

---

## 4. Scenario-to-test coverage matrix

Legend: **Manual** = `TESTING.md` item exists. **Mock** = scratch-harness result this audit (PASS/FAIL vs expected-correct). **Verdict** = overall classification. NOT TESTED = neither manual nor mock evidence exists.

### #1 Modified-click routing

| ID | Scenario | Manual | Mock | Verdict |
|---|---|---|---|---|
| T1-01 | Plain same-origin click stays in-app | `:35` | PASS | Covered (manual+mock) |
| T1-02 | Plain cross-origin click → regular window | `:36` | PASS | Covered |
| T1-03 | Ctrl+click same-origin → regular window | — | **FAIL** (not routed, not prevented) | **Missing — confirmed defect** |
| T1-04 | Meta+click same-origin | — | **FAIL** | Missing — confirmed defect |
| T1-05 | Shift+click same-origin | — | **FAIL** | Missing — confirmed defect |
| T1-06 | Alt+click same-origin | — | **FAIL** | Missing — confirmed defect (Zen Alt default NOT TESTED) |
| T1-07 | Middle-click (`button=1`, `click` event) same-origin/cross-origin | — | **FAIL** same-origin; cross-origin routes via existing path | Missing — confirmed for `click` path |
| T1-08 | Middle-click delivered only as `auxclick` | — | **FAIL** (no auxclick listener registered) | Missing — handler absence confirmed; Zen delivery NOT TESTED (R1) |
| T1-09 | `target="_blank"` same-origin plain | `:37` | PASS | Covered |
| T1-10 | `target="_self"` + Ctrl same-origin | — | **FAIL** | Missing — confirmed defect |
| T1-11 | `target="_blank"` + Ctrl (duplicate-open risk) | — | PASS (single open) | Partially covered |
| T1-12 | `target="_BLANK"` uppercase; `target="_parent"` | — | PASS (both routed) | Mock only |
| T1-12b | Named target (e.g. `target="foo"`) | — | — | **NOT TESTED** (correction pass: no scratch or committed scenario ran a named target; inspection predicts routed via the same `opensNewContext` path as `_parent`) |
| T1-13 | Download anchor plain + Ctrl, cross-origin | `:38` | PASS (never prevented) | Covered |
| T1-14 | `mailto:`, `javascript:` (plain) | — | PASS (never prevented) | Mock only |
| T1-15 | Already `defaultPrevented`; right-click `button=2` | — | PASS (left alone) | Mock only |
| T1-16 | Nested `<span>` inside cross-origin `<a>`; missing anchor; unparseable href (synthetic) | — | PASS ×3 (no throw, correct prevent) | Mock only; real detached-element dispatch NOT TESTED (R1) |
| T1-17 | Cross-origin click, no regular window & `OpenBrowserWindow` undefined/null/throws | — | **FAIL ×3** (prevented then swallowed; throw propagates) | Missing — confirmed defect |
| T1-18 | Propagation: routed click stops propagation/immediate; unrouted untouched | — | PASS (observed flags) | Mock only; conflicts with page/other-script capture listeners NOT TESTED (R1) |

### #2 Manifest request lifecycle

| ID | Scenario | Manual | Mock | Verdict |
|---|---|---|---|---|
| T2-01 | Slow success resolves after same-browser navigation (no new check) | — | **FAIL** (label=`Manifest: detected`) | Missing — confirmed defect |
| T2-02 | Stale failed response after same-browser navigation | — | **FAIL** (`unreadable`) | Missing — confirmed defect |
| T2-03 | Stale failed response after selected-browser switch | — | **FAIL** (error path lacks browser check) | Missing — confirmed defect |
| T2-04 | Stale success after browser switch | — | PASS (stays `Checking manifest…`, but item left disabled) | Mock only |
| T2-05 | Overlapping checks, newer wins | — | PASS (token works) | Mock only |
| T2-06 | Teardown (attr removal) invalidates in-flight check | — | PASS (no throw on nulled item) | Mock only |
| T2-07 | Current-doc: complete / incomplete / HTTP 500 / malformed JSON | `:21` | PASS ×4 | Covered |
| T2-08 | Missing manifest link; non-web-page document | `:21` | PASS ×2 | Covered |
| T2-09 | Same-document (SPA-like) URL change mid-flight | — | Observed stale-apply; **ambiguous expectation** | NOT TESTED as defect — needs definition (H2-2) |
| T2-10 | Redirects (manifest URL → HTTP redirect / → HTML), rapid A→B→C navigations, bfcache restore, window destruction mid-fetch | — | — | NOT TESTED (fetch redirect handling is browser-default; mock cannot prove) (R5) |
| T2-11 | Cancellation (`AbortController`) | — | Absent by inspection (no such code) | Missing — tied to T2-01 fix design |

### #3 XDG_DATA_HOME handling

| ID | Scenario | Manual | Mock | Verdict |
|---|---|---|---|---|
| T3-01 | Unset → `$HOME/.local/share/applications` | `:20` implied | PASS | Partially covered |
| T3-02 | Empty → fallback | — | **FAIL** (`/applications`) | Missing — confirmed (modulo R2 env semantics) |
| T3-03 | Valid absolute; with spaces | — | PASS ×2 | Mock only |
| T3-04 | One trailing slash; multiple trailing slashes | — | PASS / PASS-functional (`//` retained) | Mock only |
| T3-05 | Relative path → fallback (spec); tilde path; whitespace-only | — | **FAIL ×3** (used literally) | Missing — confirmed vs XDG spec (tilde-prefixed values are relative paths, hence invalid → fallback; decision recorded in §10.1) |
| T3-06 | Nonexistent / unreadable applications dir | — | **FAIL** (item enabled; generic failure at click) | Missing — confirmed (no validation) |
| T3-07 | `Services.dirsvc.get("Home")` throws (unset HOME), with and without valid XDG | — | **FAIL ×2** (load dies; Home fetched unconditionally) | Missing — confirmed |
| T3-08 | Empty `Home` path value; non-Linux OS gate | `:20` (Linux only implied) | — (OS gate by inspection PASS) | NOT TESTED (mock) for empty-Home |

### #4 Launcher discovery resilience

| ID | Scenario | Manual | Mock | Verdict |
|---|---|---|---|---|
| T4-01 | Valid single match removed; window-close scheduled | `:20` | PASS | Covered (manual happy path) |
| T4-02 | Unreadable file before valid match | — | **FAIL** (0 reads past bad file, 0 removals) | Missing — confirmed defect |
| T4-03 | Unreadable file after valid match(es) | — | **FAIL** (collected matches not deleted) | Missing — confirmed defect |
| T4-04 | Empty file; missing `Exec=`; `Exec=` empty — skipped, others processed | — | PASS ×2 | Mock only |
| T4-05 | Non-`.desktop` files never read | — | PASS | Mock only |
| T4-06 | Partial app-IDs (`app-1234`, `app-12`) do not match | — | PASS | Mock only |
| T4-07 | Multiple matches all removed | — | PASS | Mock only (manual has single-match only) |
| T4-08 | Duplicate candidate paths | — | **FAIL** (double-remove; 2nd failure → generic error after 1st deletion) | Missing — confirmed defect |
| T4-09 | File disappears / remove fails between discovery and deletion (partial deletion) | — | **FAIL** (1st deleted, generic toast, no per-file report, no close) | Missing — confirmed defect |
| T4-10 | Quoting: quoted exe path with space + quoted appId; escaped space in exe path; `Exec =` spacing | — | PASS ×3 | Mock only |
| T4-11 | Unterminated quote (malformed file) | — | PASS-safe (unmatched, no abort) | Mock only |
| T4-12 | CRLF file, appId last arg | — | **FAIL** (missed match) | Missing — confirmed defect (low severity) |
| T4-13 | First `-taskbar-tab` wrong id, second correct | — | **FAIL** (first-only `indexOf`) | Missing — confirmed (edge) |
| T4-14 | Indented ` Exec=`; argv0 = unrelated program carrying the token | — | PASS-safe / **observed deletion** | Token-only matching = hypothesis/risk (H4-1) |
| T4-15 | Symlinked `.desktop`; symlink-to-dir; invalid UTF-8 bytes; uppercase `.DESKTOP` | — | — | NOT TESTED (needs real `IOUtils`) (R4) |
| T4-16 | Validate-all-before-first-delete (content changes between scan and delete) | — | No revalidation by inspection | Partially confirmed (design gap; timing NOT TESTED) |

### #5 Window startup observer lifecycle

| ID | Scenario | Manual | Mock | Verdict |
|---|---|---|---|---|
| T5-01 | Notify with target window → opened+focused once, observer removed | `:32` happy path | PASS | Covered (happy path) |
| T5-02 | Notify with other window → ignored, observer retained | — | PASS | Mock only |
| T5-03 | Target closes before startup, no notification ever | — | **FAIL** (observerCount=1 while source alive) | Missing — confirmed defect |
| T5-04 | Late notification after target closed (if it arrives) | — | PASS (no open; removed at notify) | Mock only |
| T5-05 | Source unloads before startup → cleanup; late notify harmless | — | PASS | Mock only |
| T5-06 | Startup never arrives (no timeout) | — | **FAIL** (count=1, 0 timers scheduled) | Missing — confirmed defect |
| T5-07 | Already-finished new window → immediate open, no observer | — | PASS | Mock only |
| T5-08 | Two rapid requests → distinct windows | — | PASS (1 open each) | Mock only |
| T5-09 | Two rapid requests → same incipient window returned twice | — | **FAIL** in mock (2 opens) | Hypothesis — depends on real enumerator (H5-3/R3) |
| T5-10 | Duplicate notification same subject | — | PASS (single open) | Mock only |
| T5-11 | `addObserver` throws at registration | — | **FAIL** (throws to caller; orphan Set entry; click already prevented) | Missing — confirmed (mock fault injection) |
| T5-12 | `removeObserver` throws during `destroy()` with 2 pending | — | **FAIL** (2nd never attempted; teardown aborted) | Missing — confirmed (mock fault injection) |
| T5-13 | `openTrustedLinkIn` throws when startup fires | — | **FAIL** (propagates through observer service) | Missing — confirmed (mock fault injection) |
| T5-14 | `OpenBrowserWindow()` returns null / throws | — | **FAIL ×2** (see T1-17; shared root cause) | Missing — confirmed |
| T5-15 | This-window startup observer: notify→install; unload-before-startup→cleanup | — | PASS ×2 | Mock only |
| T5-16 | Check-to-register race (`delayedStartupFinished` flips between `:202` and `:215`) | — | — | Mostly dismissed by inspection (synchronous, no await/interleave point); NOT TESTED in Zen |

### Cross-cutting groups A–F (from the audit brief)

| Group | Scenario | Manual | Mock / inspection | Verdict |
|---|---|---|---|---|
| A Lifecycle | Repeated `taskbartab` attr remove/re-add ×3: exactly 1 click handler / pageshow listener / context item | `:39` partial (multi-window dup only) | PASS (mock DOM dedup assumed) | Partially covered |
| A | Partial initialization failure (Home throws in `createToolsButton`) | — | **FAIL**: load threw; 0 content handlers, 0 context items, 0 pageshow — no retry (`headerbar` var set at `:870` before insert at `:921` blocks re-entry) | Missing — confirmed |
| A | Cleanup idempotency (`destroy()` double-call, `remove*` on nulls) | — | PASS by inspection (`destroyed` guard `:1056`, `?.` throughout) + attr-cycle mock | Partially covered |
| A | `newWindowObservers` not cleared by `removeHeaderbar` (only `destroy`) | — | FAIL by inspection (`:938-981` vs `:1064-1067`) | Missing — confirmed (inspection) |
| A | Externally removed headerbar element → never reinstalled (var-nonnull guard `:848`) | — | **FAIL** (mock supp-2) | Missing — confirmed (mock) |
| B Multi-window | Two script instances (two Taskbar Tab windows) state isolation; simultaneous navigation | `:39` menu-dup only | — (single-instance mock only) | NOT TESTED — proposed TX-B1 (two-VM harness) |
| B | `appIdentity` cached forever, never reset on remove/re-add (`:88-96`, absent from `:938-981`) | — | By inspection | Missing — hypothesis-grade (stale identity after window reuse) |
| B | Pref read-modify-write race between two windows (`saveAppOverride` `:127-135`) | `:23-25` single-window | — | NOT TESTED |
| C Navigation/async | Rapid navigation, redirect chains | — | — | NOT TESTED (R5) |
| C | Uninstall continues after teardown mid-discovery (deletes + schedules close) | — | **FAIL** (mock supp-2: removedOk=1, closeTimers700=1) | Missing — confirmed (mock) |
| C | SPA install of link handler (`onLocationChange` `:60-64`) | `:35` implied | By inspection: relies on webProgress location-change for same-document nav | Partially covered; real delivery NOT TESTED (R5) |
| D Preferences | Corrupt JSON / wrong-type JSON / array / string-nested override values at load | `:23-25` happy paths | PASS ×5 (no load failure; `readAppOverrides` `:110-115`) | Partially covered |
| D | `getStringPref` throwing (wrong pref type) → `{}` then destructive overwrite on next save | — | By inspection (`:111-114` catch; save overwrites `:132`) | Missing — hypothesis (data-loss on save) |
| D | Saved nested value non-object spread (`{...("x")}` char indices, `:128`) | — | — | NOT TESTED |
| E DOM/events | Host replaces `#contentAreaContextMenu` node after install | — | **FAIL** (mock supp-2: item stays in detached old node; guard `:996`) | Missing — confirmed (mock) |
| E | Duplicate handlers across reinstalls; capture-phase ownership vs page/other mods | `:39` partial | PASS (mock counts) / conflicts NOT TESTED | Partially covered |
| F Compat/a11y | `gBrowserInit` undefined → load throws (`:1091` unguarded) | — | **FAIL** (mock supp-2) | Missing — confirmed (mock) |
| F | Missing `OpenBrowserWindow` / permission-panel APIs | `:18-19` happy paths | Mixed: permission panel feature-checked (`:321-346`, inspection PASS); `OpenBrowserWindow` absence → T1-17 FAIL | Partially covered |
| F | Keyboard (`Ctrl+L`, Alt+arrows, reload/Esc `:531-561`), aria labels (`:275,300,670,874`, toast `role=status` `:626`), narrow width (`TESTING.md:11`, CSS `style.css:66-74,89-91`) | `:11,15-17` manual | Presence by inspection only | Manual only — NOT TESTED automatically |

---

## 5. Confirmed defects vs unverified hypotheses

### Confirmed (code inspection + mock reproduction; real-Zen severity may vary)

| # | Defect | Severity / risk |
|---|---|---|
| C1 (#1) | Modified same-origin clicks (Ctrl/Meta/Shift/Alt/middle via `click`) are detected then ignored; the mod does not route them and the browser default applies instead (`:224-247`). What that default is per modifier is prefs/Zen-dependent and unverified (R1) — mechanism confirmed, consequence per-modifier not | **High** — core feature correctness, every modified click |
| C2 (#1/#5) | Routed click is `preventDefault`ed before routing succeeds; no regular window + missing/null/throwing `OpenBrowserWindow` swallows the click (undefined/null silently; throwing factory propagates after preventing) (`:192-194,249-252`) | **High** — link appears dead |
| C3 (#2) | Stale success after same-browser navigation overwrites new page's manifest status (`:476`) | Medium — wrong status shown |
| C4 (#2) | Stale error after same-browser navigation **or browser switch** overwrites status (`:500` token-only) | Medium |
| C5 (#3) | Empty/relative/whitespace `XDG_DATA_HOME` used literally (`/applications`, cwd-relative, …) instead of fallback (`:370-373`) | **High if triggered** — scans/deletes outside intended dir. Conditional downgrade (correction pass): the *empty-value* subcase depends on real `env.exists("")` semantics (H3-1/R2, unverified); relative/whitespace subcases are unconditional given any set value |
| C6 (#3) | `Home` dirsvc fetched unconditionally and unguarded; failure kills script load even with valid XDG (`:369,726`) | Medium — whole mod dead in that environment |
| C7 (#3) | Nonexistent applications dir never validated; Uninstall enabled, fails generically at click time (`:373,595`) | Low |
| C8 (#4) | One unreadable `.desktop` aborts all discovery; already-found matches are not deleted (`:425` in outer try) | **High** — uninstall silently broken by any stray bad file |
| C9 (#4) | Partial deletion on remove failure (earlier files gone, generic toast, window stays open); duplicate candidates double-removed (`:439-445`) | **High** — destructive partial state, no per-file report |
| C10 (#4) | CRLF Exec last-arg miss; first-`-taskbar-tab`-token-only matching (`:426,430`) | Low (edge fixtures) |
| C11 (#5) | Startup observer leaks indefinitely when target closes pre-startup or startup never arrives; no timeout/close handling (`:207-215`) | Medium — unbounded growth per failed attempt while source lives |
| C12 (#5) | Fault paths unguarded: `addObserver` throw (orphan Set entry + throw through handler), `removeObserver` throw in `destroy()` aborts remaining cleanup, `openTrustedLinkIn` throw propagates through observer service (`:207-215,1059-1067`) | Medium — teardown integrity. Conditional downgrade (correction pass): code paths are unguarded (mock fault injection); whether real `Services.obs` throws in these situations is unverified (H5-1/R3) |
| C13 (X-A) | Partial-init failure bricks install with no retry: exception in `installHeaderbar` (e.g. Home throw) leaves `headerbar` set-but-not-inserted, listeners/context-menu never installed (`:847-921,1045-1053`) | Medium |
| C14 (X-C) | Async uninstall ignores teardown: deletes files and schedules `window.close()` after `taskbartab` removal (`:420-441`, no recheck) | **High** — destructive action survives cancellation |
| C15 (X-E) | Host DOM replacement not handled: replaced context-menu node and externally removed headerbar are never repaired (var-presence guards `:848,996`) | Medium — silent feature loss after Zen rebuilds nodes. Conditional downgrade (correction pass): mechanism mock-confirmed; whether Zen actually rebuilds these nodes in supported builds is unverified (R6) |
| C16 (X-F) | Unguarded `gBrowserInit.delayedStartupFinished` (`:1091`) — API removal/change throws at load | Medium (compat). Conditional downgrade (correction pass): mechanism mock-confirmed; occurrence speculative (the global exists in current Zen; only a future/changed build triggers it) |

### Unverified hypotheses (need a maintainer/Zen decision or real-Zen evidence — do not encode as PASS/FAIL yet)

| # | Hypothesis | What would settle it |
|---|---|---|
| H1-1 | Zen delivers middle-click as `auxclick` (in addition to / instead of `click`), so a routing fix must listen to both without double-opening | Real Zen 1.25.1b + current: instrument a test page logging click/auxclick for button=1 (R1) |
| H1-2 | "App origin" = first-page origin forever is intended (links judged vs original app, not current page) | Maintainer decision; then test T1-19 (redirect/back landing cross-origin, then same-as-current-page link) |
| H3-1 | `Services.env.exists("XDG_DATA_HOME")` returns true for set-but-empty (C5 trigger) | Real Zen: set empty env in profile launch, probe via chrome script (R2) |
| H2-2 | SPA/pushState URL change should invalidate an in-flight manifest check (vs document-identity only, which current code also fails) | Maintainer definition of "navigation generation"; fix design follows |
| H4-1 | Token-only Exec matching (any program) is acceptable vs requiring argv0 to be the Zen binary | Maintainer decision (safe-deletion policy); affects T4-14 expectation |
| H4-2 | `IOUtils.remove` on a symlink unlinks the link (not target); `readUTF8` follows links and rejects invalid UTF-8 | Real Zen/IOUtils temp-fixture probe (R4) |
| H5-1 | Whether `Services.obs` in Zen delivers notifications to observers removed during dispatch, throws on removing unregistered observers, etc. | Real Zen fault probe (R3) — mock assumed standard semantics |
| H5-2 | Timeout value/mechanism for startup observers (issue says verify before choosing) | Real Zen timing measurement (R3) |
| H5-3 | Incipient window visibility to `Services.wm` enumerator (`findRegularWindow` `gBrowser` gate) during rapid double-requests | Real Zen double-click probe (R3) |
| H6-1 | `onLocationChange` fires for SPA same-document navigation in Zen (link-handler freshness) | Real Zen SPA test page (R5) |
| H6-2 | Corrupt-pref-type overwrite (`getStringPref` throw → `{}` → save overwrites) and non-object nested spread are reachable with realistic pref corruption | Mock-driveable once harness exists (§6 TX-D1); likelihood is maintainer judgment |

Refuted during audit: "#4 deletes files while still scanning" (deletion loop is separate, `:439`); "#2 overlapping checks overwrite each other" (token already prevents); "#2/#5 teardown never cleans up" (happy-path teardown works in mock — failures are in fault/edge paths only).

---

## 6. Missing regression tests, prioritized (Phase 4 specification)

Format per test: **Setup → Action → Expected → Fails if → Mocks/fixtures → Environment** (AUTO-MOCK = runs in a Node `vm` fake-globals harness once approved, no real Zen; REAL-ZEN = needs the browser; BOTH = mock logic test + Zen confirmation). All AUTO-MOCK tests use deterministic deferred promises / fault injection / direct observer notification — no sleeps or wall-clock timing (fake timers captured and fired explicitly). Priority: **P0** = destructive/wrong-behavior-on-common-path, **P1** = edge/fault paths, **P2** = compat/a11y/characterization.

### P0

| Test | Setup → Action → Expected · Fails if · Mocks · Env |
|---|---|
| **T1-03·04·05·06·10 (parameterized)** Modified same-origin routing | Setup: Taskbar Tab at `https://app.example/`, one ready regular window (mock), anchor same-origin `_self`/no-target. Action: dispatch `click` with each of Ctrl/Meta/Shift/Alt/`button=1`. Expected: each routed exactly once to regular window, `preventDefault+stopPropagation+stopImmediatePropagation`, no in-app navigation. Fails if: any modifier case unprevented/unrouted (current C1). Mocks: fake content doc + anchor + regular window (scratch harness T1-03…07). Env: AUTO-MOCK + REAL-ZEN confirm modifier defaults (R1). |
| **T1-17** No-window fallback must not swallow click | Setup: no regular window; variant A `OpenBrowserWindow` undefined, B returns null, C throws. Action: cross-origin plain click. Expected (policy pinned in correction pass, §10.1): routing failure is contained and the click is left **unprevented** so browser-default fallback applies — issue #1 requires avoiding "suppressing browser behavior when routing cannot be completed"; handler must not throw. Fails if: `prevented=true` with no open (current C2) or handler throws. Mocks: configurable `OpenBrowserWindow` stub. Env: BOTH. |
| **T2-01·02·03** Stale manifest results after navigation | Setup: doc1 with deferred fetch. Action: start check → (a) swap `contentDocument` same browser, resolve success; (b) same, reject; (c) swap `selectedBrowser`, reject. Expected: label unchanged (`Checking manifest…`) in all three; no `detected`/`unreadable` from old doc. Fails if: label takes stale value (current C3/C4). Mocks: deferred fetch, two fake docs/browsers. Env: AUTO-MOCK (deferred promise) + REAL-ZEN slow-server confirmation (R5). |
| **T3-02·05** XDG normalization | Setup: fresh script load per case with `Services.env` stub (unset/`""`/relative/`"   "`/tilde/valid-absolute/spaces/trailing slashes) and `Home=/home/test`; confirm via Uninstall command. Action: trigger uninstall, observe `IOUtils.getChildren` argument. Expected: unset/empty/invalid → `/home/test/.local/share/applications`; valid absolute respected verbatim (single-slash normalized). Fails if: `/applications` or relative/literal-tilde path scanned (current C5). Mocks: env stub + `getChildren` spy (scratch T3). Env: AUTO-MOCK + REAL-ZEN empty-env probe (R2) to confirm trigger reachability. |
| **T4-02·03** Per-file discovery isolation | Setup: temp fixture set `[bad(readError), good-match]` and `[good-match, bad, good-match2]` (mock `IOUtils`; real-Zen variant: temp dir + chmod 000 file, never the real applications dir). Action: confirm uninstall. Expected: bad file skipped with per-file error recorded; both good matches removed; success toast; close scheduled. Fails if: any bad file aborts discovery or suppresses removals (current C8). Mocks: in-memory `IOUtils` map (scratch T4-02/03). Env: AUTO-MOCK + REAL-ZEN temp-dir integration (R4). |
| **T4-08·09** Validate-then-delete; partial-failure reporting | Setup: matches with (a) a candidate changed after discovery (gated trailing read), (b) removal plan failing on a middle candidate, (c) duplicate path listed twice. Action: confirm uninstall. Expected (policy pinned in correction pass, §10.1 — sequential deletion is **not atomic** and must not pretend to be): candidates deduplicated and revalidated before first delete (changed candidate excluded); deletion-time failures isolated per file (remaining candidates still attempted, earlier successes stand); user-visible toast names each failed file; window-close only on complete success. Fails if: stale candidate deleted, later candidates skipped after a failure, generic-only toast (current C9), or double-remove attempted. Mocks: `IOUtils` remove-plan stub + gated read. Env: AUTO-MOCK + REAL-ZEN temp-dir (R4). |
| **TX-C1** Teardown must not schedule close on former Taskbar Tab window (X-C) | Setup: discovery parked at a deferred `readUTF8`/`getChildren`. Action: remove `taskbartab` attr (teardown) → release read → let loop finish. Expected (policy pinned in correction pass, §10.1): no `window.close()` scheduled on the former Taskbar Tab window, no handler throw. Whether an already-confirmed deletion completes after teardown is deliberately **not** asserted (no product behavior justifies a zero-deletion pin). Fails if: close timer scheduled after teardown (current C14). Mocks: gated `IOUtils` + root-observer trigger (scratch supp-2). Env: AUTO-MOCK. |
| **T5-03·06** Startup-observer bounded lifecycle | Setup: no regular window; `OpenBrowserWindow` returns window with `delayedStartupFinished=false`. Action: (a) set `target.closed=true`, deliver no notification, flush fake timers; (b) deliver no notification, advance fake clock past chosen timeout. Expected: observer removed from `Services.obs` and Set in both cases (close listener and/or timeout — mechanism TBD per H5-2). Fails if: observer count remains 1 (current C11). Mocks: fake obs registry + captured timers + closable fake window. Env: AUTO-MOCK + REAL-ZEN close-during-startup probe (R3). |

### P1

| Test | Setup → Action → Expected · Fails if · Mocks · Env |
|---|---|
| **T1-01·02·09·11·13·14·15** Routing regression suite (keep-green) | Parameterized plain/same-origin, cross-origin, `_blank` variants, download, `mailto:`/`javascript:`, `defaultPrevented`, `button=2`, nested-span, missing-anchor cases from §4. Expected: exactly the PASS behaviors observed in mock (single open iff routed; never prevented otherwise). Fails if: any routing/prevent flag flips. Mocks: scratch T1 matrix. Env: AUTO-MOCK (+ manual `TESTING.md:35-38` stays as Zen sanity). |
| **T1-08** auxclick | Setup: real Zen test page logging `click`/`auxclick` for middle-click; then Taskbar Tab middle-click on same-origin link. Action: middle-click. Expected (after fix): routed once, never twice. Fails if: unrouted, or two opens (click+auxclick double-fire). Mocks: real events; no mock substitute. Env: **REAL-ZEN only** (R1). |
| **T2-04·05·06·07·08** Manifest keep-green + browser-switch | Overlapping-check supersede, browser-switch success ignored, teardown invalidation, current-doc outcomes (complete/incomplete/500/bad-JSON/no-link/non-web). Expected: current PASS behaviors preserved through any #2 fix (incl. item not left disabled after ignored success — pin expected label/disabled state). Mocks: deferred fetch (scratch T2). Env: AUTO-MOCK. |
| **T2-09** SPA invalidation definition | Blocked on H2-2 decision. Once defined: same-doc URL change mid-flight → expect per definition. Env: AUTO-MOCK + REAL-ZEN SPA page (R5). |
| **T3-06** Nonexistent/unreadable dir validated | Setup: `XDG_DATA_HOME=/nonexistent-xyz`, `getChildren` rejects ENOENT (mock) / real temp-missing dir. Action: load + open Tools menu. Expected: Uninstall disabled or clearly-unavailable before click (pin UX), no raw scan attempt. Fails if: enabled then generic failure (current C7). Env: BOTH (R4 for real fs). |
| **T3-07** Home-fetch failure isolation | Setup: `dirsvc.get("Home")` throws; variants with valid XDG and without. Action: load script / open menu. Expected: no load death — valid XDG path used without Home; without XDG, Uninstall safely disabled, rest of mod alive. Fails if: IIFE throws (current C6/C13). Mocks: throwing dirsvc stub. Env: AUTO-MOCK. |
| **T4-04·05·06·07·10·11** Discovery keep-green + parser matrix | Empty/no-Exec/empty-value skips; non-`.desktop` unread; partial-ID no-match; multi-match; quoting matrix (quoted exe/appId, escaped space, `Exec =`, single vs double quotes, unterminated quote, empty quoted arg) as characterization table. Expected: match set exactly per pinned desktop-entry semantics. Mocks: in-memory fixtures. Env: AUTO-MOCK. |
| **T4-12·13** CRLF + duplicate-token matching | CRLF file with trailing appId; Exec with two `-taskbar-tab` tokens (first wrong). Expected: CRLF match removed; token policy pinned by maintainer (any-token vs first-token) then asserted. Fails if: CRLF missed (current C10). Env: AUTO-MOCK. |
| **T4-15** Symlink/UTF-8/permission real-fs | Temp dir fixtures: symlink→valid `.desktop`, symlink→dir named `x.desktop`, invalid-UTF8 bytes, chmod-000 file, file deleted mid-scan (real `IOUtils` in Zen, temp HOME/profile only). Expected: per-file isolation; symlink policy pinned (link vs target deletion). Env: **REAL-ZEN only** (R4). |
| **T5-02·04·05·07·08·10·15** Startup keep-green suite | Other-window notify ignored; late notify after close safe; source-unload cleanup; already-finished immediate open; distinct-window double request; duplicate notify single-open; this-window observer install/cleanup. Expected: current PASS behaviors preserved. Mocks: scratch T5. Env: AUTO-MOCK. |
| **T5-11·12·13** Observer fault injection | `addObserver` throws; `removeObserver` throws for first of two pending during `destroy()`; `openTrustedLinkIn` throws at notify. Expected: each failure isolated — all removals attempted, teardown completes, nothing throws through click/observer/unload handlers, no orphan Set entries. Fails if: current C12 behaviors. Mocks: fault-injectable obs/open stubs. Env: AUTO-MOCK (fault realism: REAL-ZEN probe R3). |
| **TX-A1** Partial-init recovery | Setup: make `createToolsButton` throw once (Home fault), then clear fault and re-trigger sync (attr toggle). Action: observe. Expected: headerbar + context item install on retry; no stuck set-but-uninserted headerbar. Fails if: guard blocks retry forever (current C13) or duplicate listeners. Env: AUTO-MOCK. |
| **TX-A2** `newWindowObservers` cleared on headerbar removal | Setup: pending startup observer; remove `taskbartab` attr (not full unload). Action: fire startup notify for target. Expected: no open from non-Taskbar-Tab source (or pinned alternative). Fails if: observer fires post-removal. Env: AUTO-MOCK. |
| **TX-E1** DOM replacement repair | Setup: after install, replace `#contentAreaContextMenu` node; separately remove headerbar element externally. Action: trigger sync (attr toggle / mutation). Expected: item/headerbar reinstalled into live DOM exactly once. Fails if: feature stays in detached node (current C15). Env: AUTO-MOCK + REAL-ZEN node-rebuild occurrence check (R6). |
| **TX-F1** Missing-API tolerance | Setup: `gBrowserInit` undefined; variants: `Services.env`/`dirsvc` minimal stubs. Action: load. Expected: clean no-op or degraded install, never IIFE throw leaving observers half-registered. Fails if: load throws (current C16). Env: AUTO-MOCK + REAL-ZEN on renamed-API builds when available. |

### P2

| Test | Setup → Action → Expected · Fails if · Mocks · Env |
|---|---|
| **TX-B1** Two-instance isolation | Two VM contexts (two windows) sharing one fake `Services`/`wm`: navigate/manifest-check/open-window in W1 while W2 idle and vice-versa; close W1 mid-check. Expected: no cross-talk (tokens, identity, observers are per-instance); W2 unaffected. Env: AUTO-MOCK (two-context harness). |
| **TX-B2** Identity reset on reuse | Attr remove/re-add with different first URL. Expected per pinned policy (reset vs keep). Currently keeps first identity forever. Env: AUTO-MOCK. |
| **TX-D1** Pref corruption matrix (extend) | Corrupt JSON / non-object / nested array / nested string / `getStringPref`-throws at load **and at save** (prompt stub returns a name). Expected: load survives; save never destroys unrelated overrides or writes char-spread junk. Fails if: overwrite/spread observed (§4 X-D). Env: AUTO-MOCK. |
| **TX-F2** Keyboard/aria/narrow/theme | Real Zen: keyboard-only traversal of headerbar/Tools (Ctrl+L, Alt+arrows — note `:541` uses `browser.canGoBack` while `goBack()` uses `webNavigation.canGoBack`; assert both paths), screen-reader labels present (`aria-label`/`role=status` spot-checks), narrow-width (e.g. 200px) headerbar usable, light/dark + accent variations screenshots. Manual checklist extension (`TESTING.md:11,15-17` exist; add focus/aria items). Env: **REAL-ZEN only** (R7). |
| **TX-C2** Redirects + bfcache + SPA handler freshness | Real Zen pages: manifest URL 301→200 and 301→HTML; SPA pushState link click routing; back/forward (bfcache) link routing + manifest check. Env: **REAL-ZEN only** (R5). |
| **T3-08** OS/HOME edge values | Empty-string `Home` path; non-Linux `appinfo.OS`. Expected: fallback/disabled per pin. Env: AUTO-MOCK. |

---

## 7. Tests requiring a real Zen browser environment (separate list)

| ID | What only real Zen can prove | Why mock is insufficient |
|---|---|---|
| R1 | Middle-click event delivery (`click` vs `auxclick`, order, duplicates), modifier-click browser defaults (Ctrl/Meta/Shift/Alt), click on detached/removed-during-dispatch anchors, capture-conflicts with page scripts/other mods | Gecko event dispatch + prefs; fake DOM dispatch is synthetic |
| R2 | `Services.env.exists` for set-but-empty `XDG_DATA_HOME`; `Services.dirsvc.get("Home")` failure modes in a real profile launch | Host process environment semantics |
| R3 | `OpenBrowserWindow` incipient-window visibility in `Services.wm`, `delayedStartupFinished` timing, closed-before-startup notification behavior, observer-service fault behavior, sensible timeout duration | Real window lifecycle/observer service |
| R4 | `IOUtils.getChildren/readUTF8/remove` on symlinks, directories named `*.desktop`, invalid UTF-8, permission errors, mid-scan disappearance — **temp fixtures only, never the user's real applications directory** | Gecko IOUtils semantics; node/fs mocks assume them |
| R5 | Manifest fetch redirects, slow-server races with real navigation, SPA `onLocationChange` delivery, bfcache restore, rapid multi-window navigation | Real network/navigation stack |
| R6 | Zen rebuilding `#contentAreaContextMenu`/`#appcontent` nodes in practice (does TX-E1 scenario occur?) | Host UI lifecycle |
| R7 | Keyboard focus order, aria exposure, narrow-window/scaling layout, theme variations, headerbar drag regions | Real XUL rendering/accessibility stack |
| R8 | Sine install/enable/disable cycles (script+css together), script reload in `browser.xhtml` windows, Zen 1.25.1b (README-tested) vs current 1.28b differences | Sine loader + version drift; local Zen is 1.28b, README baseline is 1.25.1b |

---

## 8. Proposed implementation order (for the follow-up work — not done here)

**Approval gate first:** adding automated tests needs new infrastructure (§1.1). Options ranked:

1. **Recommended — zero-dependency Node harness (no production change).** Port the scratch harness pattern into `tests/` using only Node builtins (`node:vm` + `node:test`/`node:assert`, Node ≥18): fake DOM/XUL, `Services`, `IOUtils`, observer registry, deferred promises, captured timers. Add a `package.json` with `"test": "node --test tests/*.test.js"` (glob form — the directory form `node --test tests/` fails on Node 24 with `Cannot find module '.../tests'`, observed in bring-up; test-infra file only; Sine reads `theme.json`, unaffected — but flag: repo currently has no `package.json`, recommend maintainer ack). Black-box only; internal functions stay private. This slot runs the §6 AUTO-MOCK tests.
2. **Real-Zen/manual only.** Extend `TESTING.md` with §7 items (auxclick page, temp-dir uninstall fixtures, close-during-startup steps). Zero infra, but every P0 logic defect stays manual-verifiable only — weak regression protection.
3. **Refactor-for-testability (production change — separate approval, out of scope here).** Export/extract pure functions (`desktopExecArguments`, XDG resolution, routing decision) for direct unit tests. Cleaner units, but touches production code contrary to this task's boundaries; only if maintainers want it later.

Once option 1 or 2 is approved, order of work:

1. Land harness + **keep-green characterization tests first** (a coalesced subset of the current PASS rows in §4: T1-01/02/09/13…, T2-05/07/08, T3-01/03, T4-01/04/06/07/10, T5-01/02/07/15, TX-D load cases — several table rows are bundled into single tests and a few scratch-only rows (escaped-space `Exec`, synthetic invalid-href, fetch arguments, multiple-trailing-slash) were not ported; see §10.1). Suite must be green before any fix work.
2. Add **P0 regression tests (red)** grouped by risk: T4-02/03 + TX-C1 (destructive), T3-02/05 (wrong directory), T1-03-related + T1-17 (routing/swallow), T2-01/02/03 (stale state), T5-03/06 (leak). Capture red output verbatim.
3. Pin the H-list decisions (H1-2 app-origin definition, H2-2 SPA generation, H4-1 argv0 policy, H5-2 timeout) with maintainers — several P0/P1 expectations depend on them.
4. Fixes land in **separate** changes (one issue per change preferred: #3 → #2 → #1 → #4 → #5 by blast radius), turning red tests green; no behavior change is smuggled into test commits.
5. Add P1 fault-injection/pathology tests (T5-11/12/13, TX-A1/E1/F1, T3-07) and P2 items.
6. Real-Zen pass (R1–R8) on README-supported Zen (1.25.1b) **and** current Zen (1.28b here), recorded as manual-checklist results in `TESTING.md` style; update `TESTING.md` items for auxclick, empty-XDG, temp-dir uninstall, close-before-startup.
7. CI (optional, needs repo-owner decision): a `node --test` GitHub Action is trivial once option 1 exists; real-Zen tests stay manual/scheduled.

If instead maintainers prefer no harness: stop after this audit, and implement only step 6's checklist expansion (still needs the R1–R8 setups built by hand).

---

## 9. Files changed by this audit

Repo at audit time: **only** `docs/testing/test-coverage-audit.md` (this file, new). No production files (`zen-pwa.uc.js`, `style.css`, `theme.json`) touched. No commits made. Scratch evidence outside repo: `/tmp/opencode/zen-pwa-audit/audit-run.js`, `results.txt`, `results.json` (may not persist; key outputs reproduced in Appendix A). Dependencies: none installed (Node builtins only in scratch harness; `npm test` attempt confirmed absence of `package.json` without installing anything). **Superseded in part by the §10 addendum**, which lists the test-harness files added after approval; production files remain untouched there too.

---

## 10. Addendum — regression harness landed after approval (2026-12-25)

Following approval of the §8 option-1 path (Node `vm` harness, zero dependencies, no production changes), the scratch harness was ported into the repo and the keep-green + P0 suites were added. **No production files were modified** (`git diff` on tracked files is empty; `git status --porcelain` shows only new untracked paths below). Nothing was committed.

New/changed files:

| File | Purpose |
|---|---|
| `tests/harness.js` | Port of the §3 scratch harness: VM loader + fake document/window/`Services`/`IOUtils`/observer registry, deferred promises, captured fake timers. Node builtins only. |
| `tests/keep-green.test.js` | 35 characterization tests for currently-correct behavior at landing (40 after the §10.2 fix-pass additions). This is a **coalesced subset** of the §4 PASS rows (several rows bundled per test; a few scratch-only rows not ported — enumerated in §10.1), not a 1:1 port of every PASS row. |
| `tests/regression-p0.test.js` | 25 executed P0 regression tests (§6) encoding expected-correct behavior for confirmed defects C1–C5, C8–C9, C11, C14 (close-scheduling aspect). **Expected red until the fixes land in separate changes.** Count mechanics: 20 `test()` declarations expand to 25 executed tests — the modified-click loop turns 1 declaration into 6 tests (Ctrl/Meta/Shift/Alt/middle/`_self`+Ctrl). At initial landing it was 18 declarations → 23 executed; the correction pass (§10.1) replaced 1 partial-deletion test with 3 tests (+2). |
| `tests/pending-hypotheses.test.js` | 13 `test.skip` placeholders for §5 H-list / §7 R-list items needing real Zen, a maintainer decision, or a future P2 test (see §10.1). |
| `package.json` | Test-infra only: `"private": true`, no dependencies, `"test": "node --test tests/*.test.js"`, `engines.node >=20`. (The glob form is required: `node --test tests/` fails on this Node with `Cannot find module '.../tests'` — observed during bring-up and fixed.) |
| `docs/testing/test-coverage-audit.md` | This addendum (§9 note + §10). |

Actual runs on this machine (Node v24.22.3), captured verbatim in `/tmp/opencode/zen-pwa-audit/full-run.txt` at the time:

```console
$ node --test tests/keep-green.test.js
ℹ tests 35  ℹ pass 35  ℹ fail 0

$ node --test tests/regression-p0.test.js     (exit 1, expected)
ℹ tests 25  ℹ pass 0  ℹ fail 25
# every failure is an AssertionError against expected-correct behavior
# (grep -c AssertionError → 25); e.g.
#   AssertionError: Ctrl+click same-origin: expected exactly one routed open, got []

$ npm test                                     (exit 1, expected while P0 is red)
ℹ tests 73  ℹ pass 35  ℹ fail 25  ℹ skipped 13
```

Interpretation, stated plainly: the keep-green suite passing proves the currently-correct behaviors are regression-pinned *in the mock harness*; the 25 P0 failures prove the audited defects reproduce *in the mock harness*. Neither is proof of real Zen behavior (§7 R1–R8 still outstanding). The suite as a whole exits non-zero until fixes for #1–#5 land; that red state is intentional and must be turned green by fix changes, not by weakening assertions. `node --check zen-pwa.uc.js` and `python3 -m json.tool theme.json`/`package.json` all still pass.

### 10.1 Correction pass (independent-review findings applied, 2026-12-25)

An independent review of the audit + suite found the classifications and counts
mostly sound, with specific overstrong/weak tests and documentation errors.
Corrections applied below — **test/audit files only, no production changes, and
no assertion was weakened merely to go green** (several pins were *strengthened*
or split; the three pins that changed were replacing invented policy with
policy now recorded explicitly):

**Test corrections (`tests/regression-p0.test.js`, `tests/keep-green.test.js`):**

- *Partial deletion (was 1 test → now 3):* the old test demanded zero removals
  when a later `remove()` failed — unrealistic, since sequential deletion is
  not atomic. Split into: (a) candidates revalidated before first deletion
  (gated trailing read; candidate changed after discovery must not be deleted),
  (b) deletion-time failure handling (remaining candidates still attempted; no
  window-close on incomplete success), (c) deletion-time failure reported per
  file in the user-visible toast. Unreadable-file tests additionally assert
  per-file error reporting (path named), success toast, and close scheduling.
- *Teardown uninstall:* zero-deletion expectation removed (no product behavior
  justified it). The test now pins only the meaningful lifecycle rule — no
  `window.close()` scheduled on a former Taskbar Tab window, no handler throw.
- *No-swallow:* assertions unchanged (`prevented === false`, no throw) but now
  backed by a recorded policy (decision log below) instead of an arbitrary pin.
- *Keep-green #2 teardown test repaired:* it previously had no assertions and
  could pass vacuously (harness `dispatch` captures handler exceptions).
  It now asserts no captured throw, label unchanged (`Checking manifest…`),
  headerbar gone from the live registry, and click handler removed.
- *#5 close vs timeout separated:* fake pending windows gained a real
  `close()` that fires `unload`/`close` listeners (harness
  `makePendingWindow`, shared by both suites, replacing two local copies).
  The close test fires **no** timers (a timeout-only fix no longer passes it);
  the never-arrives test fires timers (a close-only fix no longer passes it).
- *#2 P0 assertions strengthened:* exact label `Checking manifest…` instead of
  `notEqual`; keep-green manifest outcomes assert `disabled === false` and no
  captured handler throw. `assertNoThrew` added to the harness and used where
  `dispatch`/`notify` outs were previously ignored.

**Harness fidelity (`tests/harness.js`):** bare-global `setTimeout`/
`clearTimeout` mapped onto the captured fake-timer queue and real
`queueMicrotask` injected (a bare VM context has neither); DOM id-registry
cleanup on element removal/re-id; `querySelector` descendant search for
`#id`/tag (exercises the `insertBefore` branch for `#context-sep-navigation`,
with `nextSibling` implemented); `readUTF8` mock errors now include the path
so per-file reporting is observable. Fault-injection knobs unused by the
current suites (`homeThrows`, `obsThrowOnAdd`, `_throwOnRemove`,
`prefGetThrows`, `ioGetChildrenError`, `gBrowserInitUndefined`) are retained
deliberately for the §6 P1 tests that need them (documented in the harness
header) — they are not dead code by accident. Unused import
(`makeFakeRegularWindow` in keep-green) removed.

**Policy decision log (pins now recorded, previously implicit in tests):**

| Decision | Policy | Basis |
|---|---|---|
| Routing failure (#1) | Leave click unprevented; handler never throws | Issue #1 expected behavior: avoid "suppressing browser behavior when routing cannot be completed" |
| Deletion (#4) | Non-atomic sequential; revalidate before first delete; per-file failure isolation; toast names failed file(s); close only on complete success | Issue #4 acceptance: validate all candidates before first deletion; define safe partial-failure behavior + report which operation failed |
| Teardown uninstall (#4/X-C) | Only close-scheduling is prohibited; deletion completion after attr removal unasserted | No existing product behavior pins cancellation; closing a former Taskbar Tab window is the concrete harm |
| Tilde XDG (#3) | Fallback (tilde values are relative → invalid) | XDG Base Directory spec: paths must be absolute, relative values ignored |
| Startup lifecycle (#5) | Both mechanisms required: close handling *and* bounded timeout (value still open, H5-2) | Issue #5 acceptance lists close, failure/never-arrives, and cleanup on all paths |

**Hypothesis documentation completed:** `tests/pending-hypotheses.test.js`
grew 7 → 13 skips, adding H5-1 (observer-service fault semantics in real Zen,
R3), H5-2 (timeout value/mechanism decision + Zen timing; boundedness itself
is AUTO-MOCK P0-testable), H6-1 (`onLocationChange` SPA delivery, R5),
H6-2 (pref-save corruption — **AUTO-MOCK** P2 TX-D1, does not need Zen; still
unimplemented), R6 (DOM-node rebuild occurrence in Zen), R8 (Sine cycles +
1.25.1b-vs-current validation). Each skip names its environment; nothing in
the pending file is mock-decidable disguised as a Zen requirement, except
H6-2 which is explicitly labelled Node-testable-later.

**Keep-green subset clarification:** the 35 keep-green tests coalesce §4 PASS
rows (e.g. six manifest outcomes in one test, four XDG cases in one test) and
omit a few scratch-only PASS rows: escaped-space `Exec` (T4-10 partial),
synthetic unparseable-href anchor (T1-16 partial), fetch arguments
(credentials/cache), and multiple-trailing-slash functional equivalence
(T3-04 partial). §4 remains the scratch+manual evidence record; §10 counts
describe the committed suite only.

**Verification after correction pass (Node v24.22.3, rerun):** keep-green
35/35 pass (exit 0, incl. the repaired teardown test — its new assertions hold
on current code); regression-p0 25 executed tests, **all 25 fail** (exit 1,
25 `AssertionError`s, each at its intended first assertion — including the
three new #4 tests and the close-event #5 test); full `npm test` 73 tests =
35 pass / 25 fail / 13 skipped (exit 1, expected while P0 is red).
`node --check` on `zen-pwa.uc.js` and all `tests/*.js`, plus JSON validation
of `package.json`/`theme.json`, pass. Every remaining failure is an expected
P0 red mapped in §5 (C1, C2, C3, C4, C5, C8, C9 via its three split tests,
C11, C14 close-scheduling aspect) — no failure is caused by harness/setup
error, verified from failure messages. Production fixes remain out of scope
and unstarted.

### 10.2 Production-fix pass (2026-12-29, authorized by “Ok continue”)

Production fixes were implemented in `zen-pwa.uc.js` only (257 insertions /
47 deletions vs the audited revision at fix-pass start), in audit order
#3 → #2 → #1 → #4 → #5. **Nothing was committed or pushed** (the earlier
no-commit boundary was not explicitly lifted; version bump/CHANGELOG per
`AGENTS.md` are deferred to publish/commit time, since the Sine manifest
version must match published contents). One intended keep-green assertion
was updated for a legitimate implementation change: the non-`.desktop` test
now asserts *which paths are read* instead of an exact read count, because
revalidation legitimately reads a matching candidate twice.

Per-issue changes:

| Issue | Change in `zen-pwa.uc.js` |
|---|---|
| #3 | `findTaskbarLauncher`: XDG value used only if absolute/non-blank (empty/relative/tilde/whitespace → `$HOME/.local/share` fallback); trailing slashes normalized; `Home` fetched lazily only for the fallback and failure returns `null` (also mitigates C6). |
| #2 | `updatePWAStatus`: `isCurrentCheck` re-verifies token + selected browser + **captured document identity** after fetch and after `response.json()`, on success and error paths. Same-document (SPA) navigation does not invalidate — document identity was the chosen generation definition (H2-2 still open as a policy question). |
| #1 | `handleExternalLinkClick`: modified clicks (Ctrl/Meta/Shift/Alt/middle) now route even when same-origin/`_self`; routing is attempted *before* `preventDefault`, and the click stays unprevented if routing fails (C2 policy). `click` **and** `auxclick` listeners registered with same-activation dedup (href + numeric `timeStamp` within 50 ms across event types; duplicate event is prevented but not re-routed). MDN confirms Firefox delivers middle-click as `auxclick`; real-Zen delivery/no-double-open remains R1. |
| #4 | `uninstallWebApp`: per-file discovery isolation with named problem recording; deduplicated candidates; **revalidation re-read before first deletion**; sequential non-atomic deletion with per-file isolation, remaining candidates attempted, toast naming failed files (`Web app uninstalled (problems: …)`), close only on complete success **and** only if still a Taskbar Tab window (C14); CRLF-tolerant `Exec` splitting (C10 CRLF subcase; first-token matching and token-only argv0 unchanged, H4-1 still open). |
| #5 | `openURLInRegularWindow` now returns success/failure and every failure path is contained (find/create/open/observe). Pending-startup lifecycle is bounded three ways: startup notification, target-window `unload` listener, and a 30 s `window.setTimeout` backstop (`NEW_WINDOW_STARTUP_TIMEOUT_MS` — value chosen by the agent, **needs R3 Zen timing validation**, H5-2); source-unload `destroy()` guards each `removeObserver`. Also `gBrowserInit?.` at load (C16 mitigation). |

Incidental hardening included: `Home`-failure isolation (C6), CRLF (C10
partial), observer/`openTrustedLinkIn` fault containment (C12 code paths).
**Not implemented (still open):** C7 nonexistent-directory pre-validation
(item still enables; failure surfaces as the existing generic toast),
C13 general partial-init retry (only the Home trigger is mitigated),
C15 DOM-replacement repair, H1-2 app-origin definition, H4-1 argv0 policy,
first-`-taskbar-tab`-token semantics, and all R1–R8 real-Zen verification
(incl. auxclick delivery, empty-env semantics, `IOUtils` symlink/UTF-8
semantics, Sine/version validation, `TESTING.md` manual-checklist updates).

**Verification (Node v24.22.3, rerun after fixes):**

```console
$ npm test
ℹ tests 78  ℹ pass 65  ℹ fail 0  ℹ skipped 13   (exit 0)
# 40 keep-green (35 original + 5 fix-pass additions: auxclick handler logic ×2,
# Home-fault isolation, CRLF Exec, gBrowserInit-undefined) + 25 former-P0 now
# passing + 13 skipped hypotheses (unchanged). Per-issue subsets verified
# individually during the pass (#3 6/6, #2 7/7, #1+#5 30/30, #4 15/15).
$ node --check zen-pwa.uc.js tests/*.js   # all pass
```

All former-P0 tests are now green *in the mock harness*. That is not proof
of real Zen behavior: auxclick delivery, modifier defaults, `Services.env`
empty semantics, `IOUtils` filesystem semantics, observer timing, and Sine
loading still require the §7 real-Zen pass before any release claim.
Committing/publishing (with the `AGENTS.md` version bump + CHANGELOG)
remains a separate, not-yet-authorized step.

---

## Appendix A — Commands actually run and outputs (evidence)

```console
$ git log --oneline -1; git status --porcelain=v1 -b; git ls-files
157a602 docs: remove Helium references
## main...origin/main            (clean)
AGENTS.md CHANGELOG.md LICENSE README.md TESTING.md style.css theme.json zen-pwa.uc.js

$ wc -l zen-pwa.uc.js style.css TESTING.md
1097 zen-pwa.uc.js   629 style.css   41 TESTING.md   (41 lines = 30 checkboxes + headers)

$ ls -la .github; cat package.json; ls docs
ls: cannot access '.github': No such file or directory
cat: package.json: No such file or directory
ls: cannot access 'docs': No such file or directory

$ node --check zen-pwa.uc.js && echo NODE_CHECK_OK
NODE_CHECK_OK
$ python3 -m json.tool theme.json >/dev/null && echo THEME_JSON_OK
THEME_JSON_OK
$ npm test
npm error code ENOENT ... Could not read package.json: Error: ENOENT: no such file or directory  (zen-pwa/package.json)

$ zen-browser --version; node --version
Mozilla Zen 1.28b
v24.22.3

$ gh issue view 1|2|3|4|5 --repo SakibShahariar/zen-pwa --json number,title,state,body,labels,comments
All five OPEN, label "bug", comments: []  (bodies summarized in §2/§5; fetched 2026-12-25)

$ node /tmp/opencode/zen-pwa-audit/audit-run.js   (scratch mock harness, 96 scenarios)
===== SUMMARY (mock harness only; NOT real-Zen proof) =====
{"PASS":58,"FAIL":38}
total=96
```

Representative mock FAIL outputs (verbatim from `results.txt`):

```text
[FAIL] #1 :: Ctrl+click same-origin
    observed: routed=false prevented=false stopped=false/false openCalls=[]
[FAIL] #2 :: slow success resolves AFTER same-browser navigation (no new check)
    observed: label="Manifest: detected" docSwapped=true tokenUnchanged=true
[FAIL] #3 :: empty string
    observed: getChildren arg="/applications" uninstallDisabledAtLoad=false
[FAIL] #4 :: unreadable file BEFORE valid match aborts all
    observed: reads=[".../bad.desktop"] removes=[] removedOk=[] toasts=["! | Couldn't remove web app launcher"...]
[FAIL] #5 :: target window closes before startup; NO startup notification arrives
    observed: observerCountWhileSourceAlive=1
[FAIL] X-C supp :: uninstall in-flight when taskbartab attr removed (teardown mid-discovery)
    observed: removedOk=[".../a.desktop"] closeTimers700=1
```

Representative mock PASS outputs (keep-green baselines):

```text
[PASS] #1 :: plain cross-origin click      routed=true prevented=true openCalls=[{"url":"https://other.example/x","where":"tab"}]
[PASS] #2 :: overlapping checks: newer resolves first, older resolves second   afterOld="Manifest: detected"
[PASS] #3 :: unset                          getChildren arg="/home/test/.local/share/applications"
[PASS] #4 :: empty file + missing Exec skipped, valid match removed   removedOk=[.../app.desktop]
[PASS] #5 :: startup notification for created window   after=0 openCalls=[{"url":"https://other.example/x","where":"tab"}] focus=1
```

## Appendix B — Decision checklist (status after approval + correction pass)

1. Harness option (§8: zero-dep Node `vm` harness vs manual-only vs refactor). — **RESOLVED:** zero-dep Node `vm` harness approved and landed (§10); correction pass in §10.1.
2. `package.json` introduction acceptable? (test script only) — **RESOLVED:** added (`private`, no dependencies, glob test script; Node ≥20).
3. H-list pins. — **PARTIALLY RESOLVED (§10.1 decision log):** pinned — no-swallow fallback (unprevented), deletion policy (non-atomic, isolated, reported), teardown close-scheduling prohibition, tilde→fallback, #5 requires both close handling and a bounded timeout. **Still open:** H1-1 (auxclick delivery — needs Zen, R1), H1-2 (app-origin definition), H2-2 (SPA generation definition), H4-1 (argv0 policy), H5-2 (timeout *value*), H5-1/H3-1/H4-2/H6-1 (Zen semantics, R2–R5). Several P0 tests deliberately do not depend on the still-open pins (teardown deletion completion, timeout value); the ones that do (tilde, no-swallow) rest on the recorded log above.
4. Supported Zen versions for R1–R8 sign-off (README 1.25.1b and/or current). — **OPEN.**
5. Where the harness lives (`tests/`), naming, and whether CI is wanted. — **RESOLVED in part:** lives in `tests/` (`harness.js`, `keep-green.test.js`, `regression-p0.test.js`, `pending-hypotheses.test.js`). **CI still undecided** (suite currently exits 1 by design while P0 is red; a CI job would need the red suite acknowledged or P0 split out).
