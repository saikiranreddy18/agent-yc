// Provider dispatch — zero-dependency fetch calls. Reads keys from env:
//   OPENROUTER_API_KEY (primary, any model) | ANTHROPIC_API_KEY | OPENAI_API_KEY | NVIDIA_API_KEY
// Optional: ORACLE_MODEL to override the default model for the active provider.

const DEFAULTS = {
  openrouter: "anthropic/claude-sonnet-4.5",
  anthropic: "claude-sonnet-4-5",
  openai: "gpt-4o",
  nvidia: "meta/llama-3.1-8b-instruct",
};

export function activeProvider() {
  if (process.env.OPENROUTER_API_KEY) return "openrouter";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.NVIDIA_API_KEY) return "nvidia";
  return null;
}

export async function complete({ system, user, maxTokens = 3000 }) {
  const provider = activeProvider();
  if (!provider) {
    throw new Error(
      "No API key found. Set OPENROUTER_API_KEY, ANTHROPIC_API_KEY, or OPENAI_API_KEY."
    );
  }
  const model = process.env.ORACLE_MODEL || DEFAULTS[provider];

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.content.map((b) => b.text || "").join("");
  }

  // OpenRouter, OpenAI, and NVIDIA NIM all share the chat-completions shape.
  const base = {
    openrouter: "https://openrouter.ai/api/v1/chat/completions",
    openai: "https://api.openai.com/v1/chat/completions",
    nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
  }[provider];
  const key = {
    openrouter: process.env.OPENROUTER_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    nvidia: process.env.NVIDIA_API_KEY,
  }[provider];

  const res = await fetch(base, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${provider} ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}
