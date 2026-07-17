# ◉ Startup Oracle

A standalone startup advisor whose **brain is a database of 1000+ real startup case studies** — documented failures (post-mortems) and documented successes — researched from public sources (CB Insights' failure post-mortems, Failory, YC history, tech press).

It is **retrieval-augmented, not fine-tuned**: for every question, a retrieval engine scores all case studies (lexical + industry + cause-tag matching) and injects the ~24 most relevant into the model's context, alongside a distilled pattern playbook. The model then answers with a verdict, named pattern matches, the binding constraint, next steps, and kill criteria.

## Run

```bash
cd startup-oracle
set OPENROUTER_API_KEY=sk-or-...   # or ANTHROPIC_API_KEY / OPENAI_API_KEY
npm start                          # http://localhost:4100
```

With no API key, the LLM answer is disabled but case-study search still works.

Optional: `ORACLE_MODEL` overrides the default model, `PORT` overrides 4100.

## Anatomy of the brain

| Piece | File | Role |
|---|---|---|
| Long-term memory | `data/cases.json` | The case-study database (name, outcome, industry, funding, causes, lesson, source) |
| Recall | `src/retrieval.js` | Scores every case per query; balances failures vs successes |
| Reasoning | `src/brain.js` | System prompt: failure/success pattern playbook + output format |
| Voice | `src/llm.js` | Provider dispatch (OpenRouter / Anthropic / OpenAI, zero deps) |

## API

- `GET /api/stats` — dataset size, outcome split, top causes
- `POST /api/search {question}` — retrieval only (no key needed)
- `POST /api/advise {question}` — retrieval + LLM answer

## Updating the dataset

Drop JSON arrays of case objects into `data/raw/` and run:

```bash
npm run merge   # dedupes by company name, keeps the richest record
```

## Honesty note

Case details (dates, funding amounts) were collected by AI research agents from public web sources and may contain errors — treat the dataset as directional pattern evidence, not a financial database. Each record carries its `source`.
