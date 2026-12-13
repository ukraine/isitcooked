#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { formatMarkdownFromJson } from "../lib/report.js";

const path = process.argv[2];
if (!path) {
  console.error("Usage: node scripts/format-md.mjs <report.json>");
  process.exit(1);
}
const report = JSON.parse(readFileSync(path, "utf8"));
process.stdout.write(formatMarkdownFromJson(report));
process.stdout.write("\n");
