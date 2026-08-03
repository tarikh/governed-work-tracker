import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { parseCsv, summarizeIssues, validateTracker } from "../lib/validator.mjs";

const validItem = {
  id: "W-001",
  title: "Verify the release",
  type: "release",
  outcome: "The released change works in production",
  owner: "Ari",
  reviewer: "Sam",
  priority: "P1",
  risk_level: "high",
  work_status: "complete",
  approval: {
    required: true,
    status: "approved",
    authority: "Sam",
    evidence: ["Approval recorded in the tracker"]
  },
  release: {
    environment: "production",
    status: "verified",
    authority: "Sam",
    rollback_plan: "Restore the previous release",
    verification_evidence: ["Smoke test passed"]
  },
  dependencies: [],
  decision_refs: ["D-001"],
  acceptance_criteria: ["Primary path works"],
  evidence: ["Production URL checked"],
  next_action: "Monitor for 24 hours",
  updated_at: "2026-08-03"
};

test("accepts a fully governed item", () => {
  const { issues } = validateTracker({ schema_version: "0.1", name: "Test", items: [validItem] });
  assert.deepEqual(summarizeIssues(issues), { errors: 0, warnings: 0 });
});

test("blocks release readiness before approval", () => {
  const item = structuredClone(validItem);
  item.approval.status = "pending";
  item.approval.evidence = [];
  item.release.status = "ready";
  item.work_status = "in_review";
  item.evidence = [];
  item.release.verification_evidence = [];

  const { issues } = validateTracker({ schema_version: "0.1", name: "Test", items: [item] });
  assert.ok(issues.some((entry) => entry.code === "release-before-approval"));
});

test("requires approval evidence", () => {
  const item = structuredClone(validItem);
  item.approval.evidence = [];

  const { issues } = validateTracker({ schema_version: "0.1", name: "Test", items: [item] });
  assert.ok(issues.some((entry) => entry.code === "approval-evidence"));
});

test("detects duplicate and missing dependency IDs", () => {
  const first = structuredClone(validItem);
  const second = structuredClone(validItem);
  second.dependencies = ["W-999"];

  const { issues } = validateTracker({ schema_version: "0.1", name: "Test", items: [first, second] });
  assert.ok(issues.some((entry) => entry.code === "duplicate-id"));
  assert.ok(issues.some((entry) => entry.code === "missing-dependency"));
});

test("parses the example CSV", async () => {
  const csv = await fs.readFile(new URL("../examples/storefront-launch.csv", import.meta.url), "utf8");
  const rows = parseCsv(csv);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].id, "W-001");
  assert.equal(rows[0].title, "Confirm approved footer destinations");
});
