// Quality gate for data/training/*.jsonl before it's used in a fine-tuning
// job. Flags any example missing the structural minimums the agent is
// supposed to hit every time — cheap to run, catches the most common
// failure mode seen from small/weak teacher models (see docs/FINE_TUNING.md).
//
// Usage: node scripts/check-training-data.js [path-to-jsonl]

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const target = process.argv[2] || join(__dirname, "..", "data", "training", "agent-yc-sft.jsonl");

const REQUIRED_SECTIONS = [/verdict/i, /kill.criteria/i];
const MIN_NAMED_COMPANIES = 2;

function countBoldedNames(text) {
  // crude but effective: markdown-bolded Capitalized phrases, minus obvious
  // non-company bolded labels used in our own section headers.
  const matches = text.match(/\*\*[A-Z][\w .&'/-]{1,40}\*\*/g) || [];
  const NOISE = new Set([
    "Verdict", "Kill Criteria", "Signal vs. Story", "Pattern-Matching", "Founders",
    "Market", "Unit Economics", "Evidence of Real Demand", "What to do", "Show my work",
  ]);
  return matches.filter((m) => !NOISE.has(m.replace(/\*\*/g, ""))).length;
}

const lines = readFileSync(target, "utf8").trim().split("\n").filter(Boolean);
let flagged = 0;

console.log(`Checking ${lines.length} examples in ${target}\n`);

lines.forEach((line, i) => {
  let ex;
  try {
    ex = JSON.parse(line);
  } catch {
    console.log(`[${i}] INVALID JSON — drop this line`);
    flagged++;
    return;
  }
  const answer = ex.messages?.find((m) => m.role === "assistant")?.content || "";
  const issues = [];

  for (const re of REQUIRED_SECTIONS) {
    if (!re.test(answer)) issues.push(`missing section matching ${re}`);
  }
  const names = countBoldedNames(answer);
  if (names < MIN_NAMED_COMPANIES) issues.push(`only ${names} named company citation(s), want ${MIN_NAMED_COMPANIES}+`);
  if (answer.length < 400) issues.push(`too short (${answer.length} chars) — likely a truncated or lazy answer`);

  if (issues.length) {
    flagged++;
    console.log(`[${i}] FLAGGED: ${issues.join("; ")}`);
  }
});

console.log(`\n${flagged}/${lines.length} examples flagged for review or removal.`);
if (flagged > 0) {
  console.log("Open the JSONL, find these line numbers (0-indexed), and edit or delete them before fine-tuning.");
}
