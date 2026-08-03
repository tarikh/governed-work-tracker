#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { normalizeTracker, parseCsv, summarizeIssues, validateTracker } from "../lib/validator.mjs";

const args = process.argv.slice(2);
const jsonOutput = args.includes("--json");
const fileArg = args.find((arg) => !arg.startsWith("--"));

if (!fileArg || args.includes("--help") || args.includes("-h")) {
  console.log("Usage: gwt-validate <tracker.json|tracker.csv> [--json]");
  process.exit(fileArg ? 0 : 2);
}

try {
  const source = await fs.readFile(fileArg, "utf8");
  const extension = path.extname(fileArg).toLowerCase();
  let input;

  if (extension === ".json") {
    input = JSON.parse(source);
  } else if (extension === ".csv") {
    input = {
      schema_version: "0.1",
      name: path.basename(fileArg, extension),
      items: parseCsv(source)
    };
  } else {
    throw new Error("Only .json and .csv tracker files are supported.");
  }

  const result = validateTracker(normalizeTracker(input));
  const summary = summarizeIssues(result.issues);

  if (jsonOutput) {
    console.log(JSON.stringify({ file: fileArg, ...summary, issues: result.issues }, null, 2));
  } else {
    console.log(`Governed Work Tracker — ${fileArg}`);
    console.log("");
    for (const entry of result.issues) {
      const symbol = entry.level === "error" ? "✗" : "!";
      const location = [entry.item, entry.path].filter(Boolean).join(" · ");
      console.log(`${symbol} ${location ? `${location}: ` : ""}${entry.message}`);
    }
    if (result.issues.length === 0) console.log("✓ No issues found.");
    console.log("");
    console.log(`${summary.errors} error${summary.errors === 1 ? "" : "s"}, ${summary.warnings} warning${summary.warnings === 1 ? "" : "s"}`);
    console.log(summary.errors === 0 ? "Result: VALID" : "Result: NOT VALID");
  }

  process.exitCode = summary.errors === 0 ? 0 : 1;
} catch (error) {
  console.error(`Could not validate ${fileArg}: ${error.message}`);
  process.exitCode = 2;
}
