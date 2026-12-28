// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The audit log names accounts and what they did, so no other account of the
// machine may read it: not a new log, not one made before with other
// permissions, and not the one after a rotation. Runs against the compiled
// build (npm test builds first).
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "cuevote-audit-"));
const log = join(dir, "mcp-audit.log");
const permissions = (file) => (statSync(file).mode & 0o777).toString(8);

// Before the import: config and the limits read the environment once.
process.env.CUEVOTE_AUDIT_LOG = log;
process.env.CUEVOTE_AUDIT_MAX_BYTES = "200";
for (const file of [log, `${log}.1`, `${log}.5`]) {
  writeFileSync(file, "from before\n");
  chmodSync(file, 0o644);
}
const { audit } = await import("../dist/audit.js");

after(() => rmSync(dir, { recursive: true, force: true }));

describe("the audit log", () => {
  it("is closed to others when it was made before, and so are the rotated ones", () => {
    for (const file of [log, `${log}.1`, `${log}.5`]) assert.equal(permissions(file), "600");
  });

  it("stays closed to others after a rotation", () => {
    for (let i = 0; i < 6; i++) audit("test", { detail: "x".repeat(60) });
    assert.ok(existsSync(`${log}.1`), "the log rotated");
    assert.equal(permissions(`${log}.1`), "600");
    assert.equal(permissions(log), "600");
  });
});
