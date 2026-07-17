// Merge raw research files (data/raw/*.json — each a JSON array of case
// objects) into data/cases.json, deduping by normalized company name and
// dropping malformed entries.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rawDir = join(__dirname, "..", "data", "raw");
const outFile = join(__dirname, "..", "data", "cases.json");

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const seen = new Map();
let read = 0, dropped = 0;

for (const file of readdirSync(rawDir).filter((f) => f.endsWith(".json"))) {
  let arr;
  try {
    arr = JSON.parse(readFileSync(join(rawDir, file), "utf8"));
  } catch (e) {
    console.error(`SKIP ${file}: ${e.message}`);
    continue;
  }
  if (!Array.isArray(arr)) { console.error(`SKIP ${file}: not an array`); continue; }
  for (const c of arr) {
    read++;
    if (!c || !c.name || !c.outcome || !c.summary) { dropped++; continue; }
    if (!["failed", "success"].includes(c.outcome)) { dropped++; continue; }
    const key = norm(c.name);
    if (seen.has(key)) {
      // keep the richer record
      const prev = seen.get(key);
      const richness = (x) => (x.summary || "").length + (x.causes || []).length * 20 + (x.lesson ? 30 : 0);
      if (richness(c) > richness(prev)) seen.set(key, clean(c));
      continue;
    }
    seen.set(key, clean(c));
  }
}

function clean(c) {
  return {
    name: String(c.name).trim(),
    outcome: c.outcome,
    industry: c.industry || null,
    founded: c.founded || null,
    closed: c.closed || null,
    funding: c.funding || null,
    summary: String(c.summary).trim(),
    causes: Array.isArray(c.causes) ? c.causes : [],
    lesson: c.lesson || null,
    source: c.source || null,
  };
}

const cases = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(outFile, JSON.stringify(cases, null, 1));

const failed = cases.filter((c) => c.outcome === "failed").length;
console.log(`read ${read} → kept ${cases.length} unique (${failed} failed, ${cases.length - failed} success), dropped ${dropped} malformed`);
