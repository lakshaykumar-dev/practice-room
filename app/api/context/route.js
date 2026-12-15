import { chat, missingApiKey, parseJson } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60;

const CONTEXT_MODEL = process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";

const PROMPT = `You help people prepare for spoken interviews and meetings.
The user will give rough notes about what they are preparing for, which may contain spelling mistakes, broken grammar, shorthand, or unclear phrasing.
Rewrite their input into a clear, well-worded preparation context in 1 to 3 concise sentences so it can be used to generate relevant questions and score their answers accurately.
Preserve every specific role, experience level, technology, domain, and goal the user mentioned, without inventing details they did not provide.
Reply with ONLY JSON: {"context": "..."}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;

  const { goal } = await req.json().catch(() => ({}));
  const raw = typeof goal === "string" ? goal.trim().slice(0, 600) : "";
  if (!raw) {
    return Response.json({ error: "Tell us what you’re preparing for first." }, { status: 400 });
  }

  try {
    const reply = await chat(
      CONTEXT_MODEL,
      [
        { role: "system", content: PROMPT },
        { role: "user", content: `Raw preparation notes: ${raw}` },
      ],
      512,
    );
    const parsed = parseJson(reply);
    const context = typeof parsed?.context === "string" ? parsed.context.trim() : "";
    if (!context) throw new Error(`Could not parse context reply: ${reply}`);
    return Response.json({ context });
  } catch (e) {
    console.error("[context]", e);
    return Response.json(
      { error: "Couldn’t prepare your context right now. Check your connection and try again." },
      { status: 502 },
    );
  }
}
