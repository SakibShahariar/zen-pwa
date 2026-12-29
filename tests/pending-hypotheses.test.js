"use strict";
// Skipped placeholders for audit §5 H-list / §7 R-list items that a Node mock
// harness cannot decide (needs real Zen) or that are not yet implemented
// (AUTO-MOCK P2). Environment is tagged per test: REAL-ZEN items stay skipped
// until run in Zen; AUTO-MOCK items are future Node tests, not Zen blockers.
// See docs/testing/test-coverage-audit.md §5/§7/§10.1.
const { test } = require("node:test");

test.skip("#1/H1-1 auxclick middle-click delivery + no double-open (REAL-ZEN, R1)", () => {});
test.skip("#1/H1-2 app-origin definition after redirect/back landing (decision needed)", () => {});
test.skip("#2/H2-2 SPA same-document navigation invalidation definition (decision needed, R5)", () => {});
test.skip("#3/H3-1 Services.env.exists('') semantics in real Zen (REAL-ZEN, R2)", () => {});
test.skip("#4/H4-1 argv0 policy for Exec matching + IOUtils symlink/UTF-8 semantics (REAL-ZEN, R4; decision needed)", () => {});
test.skip("#5/H5-1 Services.obs fault semantics in real Zen: delivery to removed observers, throw conditions (REAL-ZEN, R3; code-path fault injection is AUTO-MOCK P1 T5-11/12/13)", () => {});
test.skip("#5/H5-2 startup timeout value/mechanism choice (decision + REAL-ZEN timing, R3; boundedness itself is AUTO-MOCK P0)", () => {});
test.skip("#5/H5-3 incipient-window enumerator visibility on rapid double request (REAL-ZEN, R3)", () => {});
test.skip("X/H6-1 onLocationChange delivery for SPA same-document navigation (REAL-ZEN, R5)", () => {});
test.skip("X/H6-2 pref-save corruption overwrite / non-object spread (AUTO-MOCK P2 TX-D1, not yet implemented — does not need Zen)", () => {});
test.skip("X/R6 Zen rebuilding #contentAreaContextMenu/#appcontent in practice (REAL-ZEN occurrence check; mechanism is AUTO-MOCK TX-E1 P1)", () => {});
test.skip("X/R8 Sine install/enable/disable cycles + Zen 1.25.1b vs current version validation (REAL-ZEN)", () => {});
test.skip("X-F2 keyboard/aria/narrow-width/theme checks (REAL-ZEN, R7)", () => {});
