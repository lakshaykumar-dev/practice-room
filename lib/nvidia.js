export function missingApiKey() {
  if (process.env.NVIDIA_API_KEY?.trim()) return null;
  return Response.json(
    { error: "NVIDIA_API_KEY is not configured. Add it to .env.local (for local runs) or Vercel Environment Variables and retry." },
    { status: 503 },
  );
}

// Routes run up to 60s on Vercel; finish model work inside this so the user gets our message, not a platform 504.
export const ROUTE_BUDGET_MS = 55000;
// The big model sometimes stalls with no reply at all; without a timeout the user waits forever.
const TIMEOUT_MS = 35000;
const FALLBACK_MODEL = process.env.NVIDIA_FALLBACK_MODEL || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
// After a model times out or errors, skip it for a while so every request doesn't wait 35s to find out again.
// ponytail: per-instance memory, each serverless instance learns on its own; use a shared store if that matters.
const COOLDOWN_MS = 5 * 60 * 1000;
const downUntil = new Map();

/**
 * Calls `model`, then FALLBACK_MODEL if it times out, errors, or gives a reply `parse` rejects (returns null).
 * `deadline` (epoch ms) caps the time across both tries, so a route can share one budget between several calls.
 */
export async function chat(model, messages, maxTokens, { parse = (t) => t || null, deadline = Date.now() + ROUTE_BUDGET_MS } = {}) {
  const skipPrimary = model !== FALLBACK_MODEL && downUntil.get(model) > Date.now();
  const models = model === FALLBACK_MODEL ? [model] : skipPrimary ? [FALLBACK_MODEL] : [model, FALLBACK_MODEL];
  let lastError = null;
  for (const m of models) {
    const budget = Math.min(TIMEOUT_MS, deadline - Date.now());
    if (budget < 3000) break;
    try {
      const text = await callModel(m, messages, maxTokens, budget);
      const out = parse(text);
      if (out != null) {
        downUntil.delete(m);
        return out;
      }
      lastError = new Error(`${m} gave an unusable reply: ${text.slice(0, 300)}`);
    } catch (e) {
      lastError = e;
      if (e.name === "TimeoutError" || e.name === "AbortError" || !e.status || e.status >= 500 || e.status === 429) {
        downUntil.set(m, Date.now() + COOLDOWN_MS);
      }
    }
    console.warn(`[nvidia] ${m}: ${lastError.message}`);
  }
  throw lastError ?? new Error("Ran out of time before the model could be called.");
}

async function callModel(model, messages, maxTokens, timeoutMs) {
  const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.NVIDIA_API_KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0,
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false },
    }),
  });
  if (!res.ok) {
    const err = new Error(`${model} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  const content = (await res.json().catch(() => null))?.choices?.[0]?.message?.content;
  // Reasoning models can leak their thinking even with thinking off; it must never reach a transcript or JSON parse.
  return (typeof content === "string" ? content : "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();
}

// Models sometimes wrap JSON in prose or code fences, or put braces in the prose before it:
// try each "{" until a parse works.
export function parseJson(text) {
  const end = text.lastIndexOf("}");
  for (let i = text.indexOf("{"); i !== -1 && i < end; i = text.indexOf("{", i + 1)) {
    try {
      const v = JSON.parse(text.slice(i, end + 1));
      if (v && typeof v === "object") return v;
    } catch {
      // try the next "{"
    }
  }
  return null;
}

export const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
