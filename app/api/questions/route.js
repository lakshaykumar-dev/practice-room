import { chat, missingApiKey, parseJson } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60; // two model calls can take a while on a cold start

const PROMPT = `You help people practise answering questions out loud. Given what the user is preparing for, list the 5 questions they are most likely to be asked, most common first.
Each question is one sentence, phrased the way an interviewer would ask it out loud.
Reply with ONLY JSON: {"questions": ["...", "...", "...", "...", "..."]}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;
  const { goal } = await req.json().catch(() => ({}));
  const g = typeof goal === "string" ? goal.trim().slice(0, 800) : "";
  if (!g) return Response.json({ error: "Tell us what you’re preparing for first." }, { status: 400 });

  try {
    const reply = await chat(process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b", [
      { role: "system", content: PROMPT },
      { role: "user", content: `I'm preparing for: ${g}` },
    ], 1024);
    const questions = parseJson(reply)?.questions?.filter((q) => typeof q === "string" && q.trim()).slice(0, 5);
    if (!questions?.length) throw new Error(`Could not parse questions reply: ${reply}`);
    return Response.json({ questions });
  } catch (e) {
    console.error("[questions]", e);
    return Response.json(
      { error: "Couldn’t suggest questions right now. Try again, or type your own question below." },
      { status: 502 },
    );
  }
}
