import { chat, missingApiKey, parseJson, str } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60;

const CONTEXT_MODEL = process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";

const PROMPT = `You help people prepare for spoken interviews and meetings.
The user will give rough notes about what they are preparing for, which may contain spelling mistakes, broken grammar, shorthand, or unclear phrasing.
Return:
1. "context": a clear, accurate 1 to 2 sentence summary for question generation and answer scoring, keeping every role, experience level, skill, and goal mentioned without inventing details.
2. "topicLabel": a concise 2 to 6 word highlight label (for example ".NET Developer · Web API & SQL" or "Product Manager Interview").
3. "greeting": one warm, professional, natural sentence welcoming the user to prepare for this topic and ending with a short closer like "Let's get ready." Do not use quotation marks or em dashes.
Reply with ONLY JSON: {"context": "...", "topicLabel": "...", "greeting": "..."}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;

  const { goal } = (await req.json().catch(() => null)) ?? {};
  const raw = typeof goal === "string" ? goal.trim().slice(0, 600) : "";
  if (!raw) {
    return Response.json({ error: "Tell us what you’re preparing for first." }, { status: 400 });
  }

  try {
    const result = await chat(
      CONTEXT_MODEL,
      [
        { role: "system", content: PROMPT },
        { role: "user", content: `Raw preparation notes: ${raw}` },
      ],
      512,
      {
        parse: (reply) => {
          const parsed = parseJson(reply);
          const context = str(parsed?.context, 1000);
          if (!context) return null;
          return {
            context,
            topicLabel: str(parsed.topicLabel, 80),
            greeting: str(parsed.greeting, 300).replace(/["“”]/g, ""),
          };
        },
      },
    );
    return Response.json(result);
  } catch (e) {
    console.error("[context]", e);
    return Response.json(
      { error: "Couldn’t prepare your practice room right now. Check your connection and try again." },
      { status: 502 },
    );
  }
}
