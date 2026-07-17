// Uploads data/training/agent-yc-sft.jsonl to OpenAI and launches a
// fine-tuning job, then polls until it completes. Zero dependencies —
// plain fetch against the OpenAI Files + Fine-tuning APIs.
//
// Requires OPENAI_API_KEY in startup-oracle/.env.
// Usage: node scripts/finetune-openai.js [base-model] [path-to-jsonl]

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const envPath = join(__dirname, "..", ".env");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, val] = m;
    if (!(key in process.env)) process.env[key] = val.replace(/^["']|["']$/g, "");
  }
}

const API_KEY = process.env.OPENAI_API_KEY;
const BASE_MODEL = process.argv[2] || "gpt-4o-mini-2024-07-18";
const DATA_PATH = process.argv[3] || join(__dirname, "..", "data", "training", "agent-yc-sft.jsonl");

if (!API_KEY) {
  console.error("Set OPENAI_API_KEY in startup-oracle/.env first.");
  process.exit(1);
}

async function main() {
  console.log(`Uploading ${DATA_PATH} ...`);
  const fileBuf = readFileSync(DATA_PATH);
  const form = new FormData();
  form.append("purpose", "fine-tune");
  form.append("file", new Blob([fileBuf], { type: "application/jsonl" }), "agent-yc-sft.jsonl");

  const uploadRes = await fetch("https://api.openai.com/v1/files", {
    method: "POST",
    headers: { authorization: `Bearer ${API_KEY}` },
    body: form,
  });
  if (!uploadRes.ok) throw new Error(`upload failed: ${uploadRes.status} ${await uploadRes.text()}`);
  const file = await uploadRes.json();
  console.log(`Uploaded. file id: ${file.id}`);

  console.log(`Launching fine-tuning job on ${BASE_MODEL} ...`);
  const jobRes = await fetch("https://api.openai.com/v1/fine_tuning/jobs", {
    method: "POST",
    headers: { authorization: `Bearer ${API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ training_file: file.id, model: BASE_MODEL }),
  });
  if (!jobRes.ok) throw new Error(`job creation failed: ${jobRes.status} ${await jobRes.text()}`);
  let job = await jobRes.json();
  console.log(`Job created: ${job.id} (status: ${job.status})`);

  console.log("Polling every 30s until it finishes (this can take 10-40+ minutes)...");
  while (!["succeeded", "failed", "cancelled"].includes(job.status)) {
    await new Promise((r) => setTimeout(r, 30_000));
    const pollRes = await fetch(`https://api.openai.com/v1/fine_tuning/jobs/${job.id}`, {
      headers: { authorization: `Bearer ${API_KEY}` },
    });
    job = await pollRes.json();
    console.log(`  status: ${job.status}`);
  }

  if (job.status !== "succeeded") {
    console.error(`Job ended with status "${job.status}". Check the OpenAI dashboard for details.`);
    process.exit(1);
  }

  console.log(`\nDone. Fine-tuned model id:\n  ${job.fine_tuned_model}`);
  console.log(`\nAdd this to startup-oracle/.env to use it:\n  ORACLE_MODEL=${job.fine_tuned_model}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
