# Fine-tuning Agent YC — step by step

This turns the prompted, retrieval-grounded agent into an actual fine-tuned model. Three paths, ranked by practicality for this project. Path A is what the code in this repo is built for.

---

## Path A: OpenAI fine-tuning (recommended — simplest, no GPU)

### Step 1 — Get an API key with fine-tuning access
Create a key at platform.openai.com. Any standard key works; fine-tuning is billed per training token, separately from inference.

Add it to `startup-oracle/.env`:
```
OPENAI_API_KEY=sk-...
```

### Step 2 — Generate a bigger, cleaner training set with a strong teacher model
The bootstrap dataset in `data/training/agent-yc-sft.jsonl` was generated with a small NVIDIA-hosted model and has real quality gaps (some examples cite zero comparable companies). Regenerate it using GPT-4o as the teacher — much higher and more consistent quality:

```bash
cd startup-oracle
# .env: OPENAI_API_KEY=sk-...  (leave NVIDIA_API_KEY in place or remove — OPENAI takes priority in src/llm.js)
node scripts/generate-training-data.js
```

Optionally widen `scripts/scenarios.js` first — for a real fine-tune you want 100-300+ diverse examples, not 20. Add more founder-pitch strings covering different industries, stages, red flags, and green flags. More scenario diversity = better generalization.

### Step 3 — Review and filter the dataset
Fine-tuning on bad examples teaches the model to be bad. Run the quality scan and drop anything weak:

```bash
node scripts/check-training-data.js
```

This flags any example that doesn't cite at least 2 named companies, or that skips a required section (Verdict, Kill criteria). Manually edit or delete the flagged lines in `data/training/agent-yc-sft.jsonl` before proceeding — this step matters more than any other for output quality.

### Step 4 — Upload and launch the fine-tuning job

```bash
node scripts/finetune-openai.js
```

This uploads the JSONL, creates a fine-tuning job on `gpt-4o-mini-2024-07-18` (cheapest solid base for this), and polls until it completes (typically 10-40 minutes for a few hundred examples). It prints the resulting fine-tuned model ID, e.g. `ft:gpt-4o-mini-2024-07-18:your-org::abc123`.

### Step 5 — Point the app at the fine-tuned model

```
# .env
ORACLE_MODEL=ft:gpt-4o-mini-2024-07-18:your-org::abc123
```

Restart the server. `src/llm.js` already reads `ORACLE_MODEL` for whichever provider is active, so no code change needed.

### Step 6 — A/B it
Run the same 5-10 pitches through both the fine-tuned model and the current prompted approach (swap `ORACLE_MODEL` back and forth) and compare. Fine-tuning should reduce prompt length needed (you can shrink the system prompt since the behavior is now baked into weights) and increase consistency — but the *content* ceiling is still bounded by the training data quality.

---

## Path B: NVIDIA NeMo Customizer (open-weight, stays on NVIDIA infra)

Fine-tunes an open model (e.g. Llama 3.1) hosted on NVIDIA's cloud. More setup than Path A:

1. Requires NVIDIA AI Foundry / NGC access — a different entitlement than the `integrate.api.nvidia.com` inference key already in `.env`. Check access at build.nvidia.com under "Customize."
2. Upload training data (same JSONL, reformatted to NeMo's expected schema — differs slightly from OpenAI's `messages` format) to NeMo Data Store.
3. Configure and launch a customization job (LoRA is the practical choice — full fine-tune needs much more data and compute) via the NeMo Microservices API.
4. Deploy the resulting LoRA-adapted model as a NIM endpoint, then point `ORACLE_MODEL` and `src/llm.js`'s NVIDIA base URL at it.

This path is worth it only if you want to stay fully on open-weight models rather than OpenAI. It's real infrastructure work — expect a day, not an hour.

## Path C: Self-hosted LoRA (full control, most work)

1. Rent a GPU (RunPod, Lambda Labs, Vast.ai — an A100 40GB is enough for LoRA on a 7-8B model).
2. Use Unsloth or Axolotl (both handle LoRA fine-tuning of Llama/Mistral-class models with minimal boilerplate) and point them at `data/training/agent-yc-sft.jsonl` (may need reformatting from chat-messages to the tool's expected prompt/completion shape — Unsloth has an OpenAI-format loader).
3. Train (a few hours for a few hundred examples on one GPU), merge the LoRA adapter, and either serve it yourself (vLLM/TGI) or upload to a host that serves custom checkpoints.
4. Point `src/llm.js` at your new inference endpoint (add a new provider block, same shape as the existing ones).

Only worth it if you want zero per-token inference cost long-term and don't mind hosting.

---

## What "good" training data looks like for this agent

Every example should, at minimum:
- Open with a one-line verdict (take the meeting / write the check / pass)
- Cite 3+ real companies from the CASE FILES with a specific mechanism, not just a name-drop
- Include at least one specific number-based benchmark (weekly growth %, burn multiple, NRR, CAC payback)
- Close with a kill criterion stated as a number + timeframe

The calibration example already baked into `src/brain.js`'s system prompt (the grocery-delivery example) is the gold-standard shape — use it as the rubric when filtering.
