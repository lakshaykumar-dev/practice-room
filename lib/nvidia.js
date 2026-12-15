export function missingApiKey() {
  if (process.env.NVIDIA_API_KEY?.trim()) return null;
  return Response.json(
    { error: "NVIDIA_API_KEY is not configured. Add it to .env.local (for local runs) or Vercel Environment Variables and retry." },
    { status: 503 },
  );
}

export async function chat(model, messages, maxTokens) {
  const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.NVIDIA_API_KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0,
      max_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false },
    }),
  });
  if (!res.ok) throw new Error(`${model} failed (${res.status}): ${await res.text()}`);
  return ((await res.json()).choices?.[0]?.message?.content ?? "").trim();
}

// Models sometimes wrap JSON in prose or code fences; take the first {...} block.
export function parseJson(text) {
  try {
    return JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "null");
  } catch {
    return null;
  }
}
