import { chat, missingApiKey, parseJson, str } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60;

const PROMPT = `You are an interviewer running a practice session. You get what the candidate is preparing for and their recent attempts (question, what they said, score out of 10, feedback), newest first.
Pick the ONE best next question:
- Latest score below 5: ask an easier or narrower question on the same weak area, so they can rebuild it.
- Score 5 to 7: ask a follow-up that probes the gap the feedback pointed out.
- Score 8 or more: move to a harder question or a different important area for their goal.
Never repeat a question already asked. Phrase it the way an interviewer would ask it out loud, in one sentence.
Reply with ONLY JSON: {"question": "...", "reason": "<one short sentence on why this question, addressed to the candidate>"}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;
  const body = (await req.json().catch(() => null)) ?? {};
  const goal = str(body.goal, 800);
  const attempts = (Array.isArray(body.attempts) ? body.attempts : [])
    .slice(0, 6)
    .map((a) => ({
      question: str(a?.question, 500),
      answer: str(a?.transcript, 1500),
      score: Number(a?.score),
      feedback: str(a?.feedback, 600),
    }))
    .filter((a) => a.question);
  const asked = new Set(attempts.map((a) => a.question.toLowerCase()));
  if (!goal || !attempts.length) {
    return Response.json({ error: "Answer at least one question first." }, { status: 400 });
  }

  try {
    const next = await chat(process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b", [
      { role: "system", content: PROMPT },
      { role: "user", content: `Preparing for: ${goal}\n\nRecent attempts:\n${JSON.stringify(attempts, null, 1)}` },
    ], 512, {
      // Repeating a question just answered counts as a bad reply, so the fallback model gets a go.
      parse: (reply) => {
        const data = parseJson(reply);
        const question = str(data?.question, 500);
        return question && !asked.has(question.toLowerCase()) ? { question, reason: str(data?.reason, 300) } : null;
      },
    });
    return Response.json(next);
  } catch (e) {
    console.error("[next-question]", e);
    return Response.json({ error: "Couldn’t pick the next question right now. Try again." }, { status: 502 });
  }
}
