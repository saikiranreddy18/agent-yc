// Bootstraps a fine-tuning dataset by running the current retrieval-grounded
// agent against a diverse set of founder pitches and recording (system +
// user + assistant) triples in OpenAI chat-fine-tuning JSONL format.
//
// This is a bootstrap, not ground truth: outputs come from whatever provider
// is currently configured (see src/llm.js). Review/edit data/training/*.jsonl
// before using it to fine-tune — treat it as a strong first draft, same as
// any distillation-style dataset.
//
// Usage: node scripts/generate-training-data.js

import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { retrieve } from "../src/retrieval.js";
import { SYSTEM_PROMPT, buildPrompt } from "../src/brain.js";
import { complete, activeProvider } from "../src/llm.js";
import { SCENARIOS } from "./scenarios.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env the same way server.js does, so this works standalone.
const envPath = join(__dirname, "..", ".env");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, val] = m;
    if (!(key in process.env)) process.env[key] = val.replace(/^["']|["']$/g, "");
  }
}

async function main() {
  const provider = activeProvider();
  if (!provider) {
    console.error("No LLM provider configured — set an API key in .env first.");
    process.exit(1);
  }
  console.log(`Bootstrapping training data with provider: ${provider}`);

  const outDir = join(__dirname, "..", "data", "training");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "agent-yc-sft.jsonl");

  const lines = [];
  let ok = 0, failed = 0;

  for (let i = 0; i < SCENARIOS.length; i++) {
    const pitch = SCENARIOS[i];
    process.stdout.write(`[${i + 1}/${SCENARIOS.length}] generating... `);
    try {
      const cases = retrieve(pitch, { limit: 16 }); // smaller context = cheaper, cleaner training examples
      const userMsg = buildPrompt(pitch, cases);
      const answer = await complete({ system: SYSTEM_PROMPT, user: userMsg, maxTokens: 1200 });

      lines.push(
        JSON.stringify({
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userMsg },
            { role: "assistant", content: answer },
          ],
        })
      );
      ok++;
      console.log("done");
    } catch (err) {
      failed++;
      console.log(`FAILED: ${err.message}`);
    }
  }

  writeFileSync(outPath, lines.join("\n") + "\n");
  console.log(`\nWrote ${ok} examples to ${outPath} (${failed} failed)`);
  console.log("Review these before fine-tuning — this is a bootstrap dataset from the current model, not curated ground truth.");
}

main();
