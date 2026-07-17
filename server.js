// Startup Oracle — standalone advisor server.
//   GET  /            → advisor UI
//   GET  /api/stats   → dataset stats (total cases, outcome split, top causes)
//   POST /api/advise  → { question } → retrieval → LLM → { answer, cases }
//   POST /api/search  → { question } → retrieval only (works with no API key)

import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { retrieve, stats } from "./src/retrieval.js";
import { SYSTEM_PROMPT, buildPrompt } from "./src/brain.js";
import { complete, activeProvider } from "./src/llm.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Minimal .env loader (no deps): KEY=VALUE per line, existing env vars win.
const envPath = join(__dirname, ".env");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, val] = m;
    if (!(key in process.env)) process.env[key] = val.replace(/^["']|["']$/g, "");
  }
}

const PORT = process.env.PORT || 4100;

function json(res, code, body) {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(readFileSync(join(__dirname, "public", "index.html")));
      return;
    }

    if (req.method === "GET" && req.url === "/api/stats") {
      json(res, 200, { ...stats(), provider: activeProvider() });
      return;
    }

    if (req.method === "POST" && req.url === "/api/search") {
      const { question } = await readBody(req);
      if (!question) return json(res, 400, { error: "question required" });
      json(res, 200, { cases: retrieve(question, { limit: 24 }) });
      return;
    }

    if (req.method === "POST" && req.url === "/api/advise") {
      const { question } = await readBody(req);
      if (!question) return json(res, 400, { error: "question required" });
      const cases = retrieve(question, { limit: 24 });
      const answer = await complete({
        system: SYSTEM_PROMPT,
        user: buildPrompt(question, cases),
      });
      json(res, 200, { answer, cases });
      return;
    }

    json(res, 404, { error: "not found" });
  } catch (err) {
    json(res, 500, { error: String(err.message || err) });
  }
});

server.listen(PORT, () => {
  const s = stats();
  console.log(`Startup Oracle on http://localhost:${PORT}`);
  console.log(`Brain: ${s.total} case studies (${s.byOutcome.failed || 0} failures, ${s.byOutcome.success || 0} successes)`);
  console.log(`Provider: ${activeProvider() || "NONE — set OPENROUTER_API_KEY / ANTHROPIC_API_KEY / OPENAI_API_KEY (search still works)"}`);
});
