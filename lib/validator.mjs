const ENUMS = {
  type: ["change", "task", "deliverable", "decision", "risk", "question", "approval", "release"],
  priority: ["P0", "P1", "P2", "P3"],
  risk_level: ["low", "medium", "high", "critical"],
  work_status: ["proposed", "ready", "in_progress", "in_review", "blocked", "complete", "superseded"],
  approval_status: ["not_required", "pending", "approved", "rejected"],
  release_environment: ["not_applicable", "local", "preview", "staging", "production", "external"],
  release_status: ["not_applicable", "not_ready", "ready", "released", "verified", "rolled_back"]
};

const REQUIRED = ["id", "title", "type", "outcome", "owner", "work_status", "next_action", "updated_at"];

const HEADER_ALIASES = {
  work_item: "title",
  item: "title",
  risk: "risk_level",
  environment: "release_environment",
  rollback: "rollback_plan",
  verification: "verification_evidence",
  approval_required_: "approval_required"
};

function scalar(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function keyName(value) {
  const normalized = scalar(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return HEADER_ALIASES[normalized] ?? normalized;
}

function enumValue(value, { upper = false } = {}) {
  const cleaned = scalar(value).replace(/[\s-]+/g, "_");
  return upper ? cleaned.toUpperCase() : cleaned.toLowerCase();
}

function booleanValue(value) {
  if (typeof value === "boolean") return value;
  const cleaned = scalar(value).toLowerCase();
  if (["true", "yes", "y", "1"].includes(cleaned)) return true;
  if (["false", "no", "n", "0"].includes(cleaned)) return false;
  return null;
}

function listValue(value) {
  if (Array.isArray(value)) return value.map(scalar).filter(Boolean);
  const cleaned = scalar(value);
  if (!cleaned) return [];
  return cleaned.split(/\s*\|\s*/).map(scalar).filter(Boolean);
}

function issue(level, code, message, item = null, path = null) {
  return { level, code, message, item, path };
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (row.some((cell) => scalar(cell))) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field.replace(/\r$/, ""));
  if (row.some((cell) => scalar(cell))) rows.push(row);
  if (rows.length === 0) return [];

  const headers = rows[0].map(keyName);
  return rows.slice(1).map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""])));
}

export function normalizeItem(input) {
  const approval = input.approval && typeof input.approval === "object" ? input.approval : {};
  const release = input.release && typeof input.release === "object" ? input.release : {};

  return {
    id: scalar(input.id),
    title: scalar(input.title ?? input.work_item),
    type: enumValue(input.type),
    outcome: scalar(input.outcome),
    owner: scalar(input.owner),
    reviewer: scalar(input.reviewer),
    priority: enumValue(input.priority, { upper: true }),
    risk_level: enumValue(input.risk_level ?? input.risk),
    work_status: enumValue(input.work_status),
    approval: {
      required: booleanValue(approval.required ?? input.approval_required),
      status: enumValue(approval.status ?? input.approval_status),
      authority: scalar(approval.authority ?? input.approval_authority),
      evidence: listValue(approval.evidence ?? input.approval_evidence)
    },
    release: {
      environment: enumValue(release.environment ?? input.release_environment ?? input.environment),
      status: enumValue(release.status ?? input.release_status),
      authority: scalar(release.authority ?? input.release_authority),
      rollback_plan: scalar(release.rollback_plan ?? input.rollback_plan),
      verification_evidence: listValue(release.verification_evidence ?? input.verification_evidence)
    },
    dependencies: listValue(input.dependencies),
    decision_refs: listValue(input.decision_refs),
    acceptance_criteria: listValue(input.acceptance_criteria),
    evidence: listValue(input.evidence),
    next_action: scalar(input.next_action),
    due_date: scalar(input.due_date),
    updated_at: scalar(input.updated_at),
    notes: scalar(input.notes),
    health: scalar(input.health)
  };
}

export function normalizeTracker(input) {
  const rawItems = Array.isArray(input) ? input : input?.items;
  return {
    schema_version: scalar(input?.schema_version || "0.1"),
    name: scalar(input?.name || "Imported tracker"),
    description: scalar(input?.description),
    created_at: scalar(input?.created_at),
    updated_at: scalar(input?.updated_at),
    items: Array.isArray(rawItems) ? rawItems.map(normalizeItem) : []
  };
}

export function validateTracker(input) {
  const tracker = normalizeTracker(input);
  const issues = [];

  if (tracker.schema_version !== "0.1") {
    issues.push(issue("error", "schema-version", `Expected schema_version 0.1; received ${tracker.schema_version || "blank"}.`, null, "schema_version"));
  }
  if (!tracker.name) issues.push(issue("error", "required", "Tracker name is required.", null, "name"));
  if (!Array.isArray(tracker.items)) issues.push(issue("error", "required", "Tracker items must be an array.", null, "items"));

  const seen = new Set();
  const ids = new Set(tracker.items.map((item) => item.id).filter(Boolean));

  for (const item of tracker.items) {
    const itemId = item.id || "(missing ID)";

    for (const field of REQUIRED) {
      if (!item[field]) issues.push(issue("error", "required", `${field} is required.`, itemId, field));
    }
    if (!/^W-\d{3,}$/.test(item.id)) issues.push(issue("error", "id-format", "ID must match W-###.", itemId, "id"));
    if (seen.has(item.id)) issues.push(issue("error", "duplicate-id", `${item.id} is defined more than once.`, itemId, "id"));
    seen.add(item.id);

    for (const [field, values] of Object.entries(ENUMS)) {
      const actual = field === "approval_status"
        ? item.approval.status
        : field === "release_environment"
          ? item.release.environment
          : field === "release_status"
            ? item.release.status
            : item[field];
      if (!actual && ["priority", "risk_level"].includes(field)) continue;
      if (!values.includes(actual)) {
        issues.push(issue("error", "enum", `${field} must be one of: ${values.join(", ")}.`, itemId, field));
      }
    }

    if (item.approval.required === null) {
      issues.push(issue("error", "boolean", "approval.required must be true or false.", itemId, "approval.required"));
    } else if (item.approval.required) {
      if (!item.approval.authority) issues.push(issue("error", "approval-authority", "Approval is required but no approval authority is named.", itemId, "approval.authority"));
      if (item.approval.status === "not_required") issues.push(issue("error", "approval-state", "Required approval cannot have status not_required.", itemId, "approval.status"));
      if (item.approval.status === "approved" && item.approval.evidence.length === 0) {
        issues.push(issue("error", "approval-evidence", "Approved work needs approval evidence.", itemId, "approval.evidence"));
      }
    } else if (item.approval.status !== "not_required") {
      issues.push(issue("error", "approval-state", "When approval is not required, approval status must be not_required.", itemId, "approval.status"));
    }

    if (item.release.environment === "not_applicable" && item.release.status !== "not_applicable") {
      issues.push(issue("error", "release-state", "A not_applicable environment requires release status not_applicable.", itemId, "release.status"));
    }
    if (item.release.environment !== "not_applicable" && item.release.status === "not_applicable") {
      issues.push(issue("error", "release-state", "A release environment requires a release status.", itemId, "release.status"));
    }
    if (["ready", "released", "verified"].includes(item.release.status) && item.approval.required && item.approval.status !== "approved") {
      issues.push(issue("error", "release-before-approval", `Release status ${item.release.status} requires approved human approval.`, itemId, "release.status"));
    }
    if (["released", "verified"].includes(item.release.status) && !item.release.authority) {
      issues.push(issue("error", "release-authority", `Release status ${item.release.status} requires a named release authority.`, itemId, "release.authority"));
    }
    if (item.release.environment === "production" && ["ready", "released", "verified"].includes(item.release.status)) {
      if (!item.release.authority) issues.push(issue("error", "release-authority", "Production readiness requires a named release authority.", itemId, "release.authority"));
      if (!item.release.rollback_plan) issues.push(issue("error", "rollback", "Production readiness requires a rollback plan.", itemId, "release.rollback_plan"));
    }
    if (item.release.status === "verified" && item.release.verification_evidence.length === 0) {
      issues.push(issue("error", "verification-evidence", "Verified work needs verification evidence.", itemId, "release.verification_evidence"));
    }
    if (item.release.status === "verified" && item.work_status !== "complete") {
      issues.push(issue("warning", "verified-incomplete", "Release is verified but work status is not complete.", itemId, "work_status"));
    }

    if (item.acceptance_criteria.length === 0) issues.push(issue("error", "acceptance", "At least one acceptance criterion is required.", itemId, "acceptance_criteria"));
    if (item.work_status === "complete" && item.evidence.length === 0) issues.push(issue("error", "completion-evidence", "Complete work needs evidence of completion.", itemId, "evidence"));
    if (item.work_status === "in_review" && !item.reviewer) issues.push(issue("warning", "reviewer", "Work is in review but no reviewer is named.", itemId, "reviewer"));
    if (["high", "critical"].includes(item.risk_level) && item.release.environment !== "not_applicable" && !item.release.rollback_plan) {
      issues.push(issue("warning", "risk-rollback", `${item.risk_level} risk work has no rollback plan.`, itemId, "release.rollback_plan"));
    }

    if (item.updated_at && !isDate(item.updated_at)) issues.push(issue("error", "date", "updated_at must be a valid YYYY-MM-DD date.", itemId, "updated_at"));
    if (item.due_date && !isDate(item.due_date)) issues.push(issue("error", "date", "due_date must be a valid YYYY-MM-DD date.", itemId, "due_date"));
    if (item.dependencies.includes(item.id)) issues.push(issue("error", "self-dependency", "A work item cannot depend on itself.", itemId, "dependencies"));
    for (const dependency of item.dependencies) {
      if (!/^W-\d{3,}$/.test(dependency)) issues.push(issue("error", "dependency-format", `${dependency} must match W-###.`, itemId, "dependencies"));
      else if (!ids.has(dependency)) issues.push(issue("error", "missing-dependency", `${dependency} is referenced but not defined in this tracker.`, itemId, "dependencies"));
    }
    for (const decision of item.decision_refs) {
      if (!/^D-\d{3,}$/.test(decision)) issues.push(issue("error", "decision-format", `${decision} must match D-###.`, itemId, "decision_refs"));
    }
  }

  return { tracker, issues };
}

export function summarizeIssues(issues) {
  return {
    errors: issues.filter((entry) => entry.level === "error").length,
    warnings: issues.filter((entry) => entry.level === "warning").length
  };
}
