// Retrieval engine — the mechanism that makes the "brain" scale past what fits
// in a prompt. The full dataset lives in data/cases.json; for each query we
// score every case study and inject only the most relevant ones into context.
//
// Scoring is lightweight lexical + tag matching (no embeddings, no deps):
//   - token overlap between the query and the case's name/industry/summary/lesson
//   - industry keyword boost
//   - cause-tag keyword boost (e.g. query mentions "pricing" → pricing-cost-issues)
//   - a balance pass so results always include both failures and successes

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const STOPWORDS = new Set(
  "a an the and or but for with without of in on at to from by is are was were be been being it its this that these those i we you they my our your their how what why when who should would could can will do does did not no yes if then than as about into over under again more most other some such only own same so too very just want wants make makes making build building app idea startup company business".split(
    " "
  )
);

function tokenize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

// Query keywords → cause tags they hint at. Lets "we're burning cash on ads"
// surface ran-out-of-money / bad-marketing cases even without lexical overlap.
const TAG_HINTS = {
  money: ["ran-out-of-money", "unit-economics", "capital-efficiency"],
  cash: ["ran-out-of-money", "unit-economics", "capital-efficiency"],
  funding: ["ran-out-of-money", "capital-efficiency"],
  runway: ["ran-out-of-money", "capital-efficiency"],
  burn: ["ran-out-of-money", "scaled-too-fast", "unit-economics"],
  price: ["pricing-cost-issues", "pricing-innovation", "unit-economics"],
  pricing: ["pricing-cost-issues", "pricing-innovation", "unit-economics"],
  cheap: ["pricing-cost-issues", "pricing-innovation"],
  competitor: ["outcompeted", "positioning"],
  competition: ["outcompeted"],
  market: ["no-market-need", "product-market-fit", "mistimed"],
  demand: ["no-market-need", "product-market-fit"],
  users: ["no-market-need", "bottom-up-adoption", "ignored-customers"],
  growth: ["scaled-too-fast", "viral-loop", "distribution-innovation"],
  scale: ["scaled-too-fast", "network-effects"],
  scaling: ["scaled-too-fast"],
  viral: ["viral-loop", "community-led"],
  marketing: ["bad-marketing", "distribution-innovation", "brand"],
  ads: ["bad-marketing", "unit-economics"],
  cofounder: ["founder-disputes", "wrong-team", "founder-market-fit"],
  founder: ["founder-disputes", "founder-market-fit", "wrong-team"],
  team: ["wrong-team", "founder-disputes"],
  hire: ["wrong-team"],
  hiring: ["wrong-team", "scaled-too-fast"],
  pivot: ["pivot-gone-bad", "pivot-success", "lost-focus"],
  legal: ["legal-regulatory"],
  regulation: ["legal-regulatory"],
  regulatory: ["legal-regulatory"],
  fraud: ["fraud"],
  timing: ["mistimed", "timing"],
  early: ["mistimed", "timing"],
  late: ["mistimed", "outcompeted"],
  platform: ["platform-dependency", "platform-play"],
  api: ["platform-dependency"],
  community: ["community-led", "network-effects"],
  niche: ["focus-niche-first"],
  bootstrap: ["capital-efficiency"],
  bootstrapped: ["capital-efficiency"],
  subscription: ["pricing-innovation", "unit-economics"],
  churn: ["ignored-customers", "poor-product"],
  retention: ["ignored-customers", "product-market-fit"],
  product: ["poor-product", "superior-ux", "product-market-fit"],
  design: ["superior-ux"],
  sales: ["sales-motion", "no-business-model"],
  revenue: ["no-business-model", "unit-economics"],
  monetize: ["no-business-model", "pricing-innovation"],
  monetization: ["no-business-model", "pricing-innovation"],
  free: ["no-business-model", "pricing-innovation"],
};

let _cases = null;

export function loadCases() {
  if (!_cases) {
    const raw = readFileSync(join(__dirname, "..", "data", "cases.json"), "utf8");
    _cases = JSON.parse(raw);
    for (const c of _cases) {
      c._tokens = new Set(
        tokenize(`${c.name} ${c.industry} ${c.summary} ${c.lesson} ${(c.causes || []).join(" ")}`)
      );
    }
  }
  return _cases;
}

/**
 * Retrieve the most relevant case studies for a query.
 * Returns a balanced set: failures AND successes always both present.
 */
export function retrieve(query, { limit = 24 } = {}) {
  const cases = loadCases();
  const qTokens = tokenize(query);
  const qSet = new Set(qTokens);

  const hintedTags = new Set();
  for (const t of qTokens) {
    for (const tag of TAG_HINTS[t] || []) hintedTags.add(tag);
  }

  const scored = cases.map((c) => {
    let score = 0;
    for (const t of qSet) {
      if (c._tokens.has(t)) score += 2;
      // partial industry match ("food" matches "food-delivery")
      if ((c.industry || "").toLowerCase().includes(t)) score += 3;
    }
    for (const tag of c.causes || []) {
      if (hintedTags.has(tag)) score += 4;
    }
    return { c, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Balance: at least 40% failures and 25% successes in the final set,
  // topped up with the highest scorers regardless of outcome.
  const failures = scored.filter((s) => s.c.outcome === "failed");
  const successes = scored.filter((s) => s.c.outcome === "success");
  const minFail = Math.floor(limit * 0.4);
  const minSucc = Math.floor(limit * 0.25);

  const picked = new Set();
  const result = [];
  const take = (arr, n) => {
    for (const s of arr) {
      if (result.length >= limit || n <= 0) break;
      if (!picked.has(s.c.name)) {
        picked.add(s.c.name);
        result.push(s.c);
        n--;
      }
    }
  };
  take(failures, minFail);
  take(successes, minSucc);
  take(scored.map((s) => s), limit); // top up by overall score

  // strip the internal search index before handing cases back to callers
  return result.slice(0, limit).map(({ _tokens, ...c }) => c);
}

export function stats() {
  const cases = loadCases();
  const byOutcome = {};
  const byCause = {};
  for (const c of cases) {
    byOutcome[c.outcome] = (byOutcome[c.outcome] || 0) + 1;
    for (const t of c.causes || []) byCause[t] = (byCause[t] || 0) + 1;
  }
  return { total: cases.length, byOutcome, topCauses: Object.entries(byCause).sort((a, b) => b[1] - a[1]).slice(0, 20) };
}
