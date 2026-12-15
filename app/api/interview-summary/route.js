import { chat, missingApiKey, parseJson } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60;

const SCORE_MODEL = process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";

const SUMMARY_PROMPT = `You are an experienced interviewer and communication coach reviewing a complete 5-question spoken mock interview.
Write an honest, calm overall assessment based on the candidate's answers and per-question scores.
Reply with ONLY JSON:
{"summary": "<2-4 honest sentences summarizing overall readiness and patterns across answers>", "strengths": ["<short strength>", ...], "focusAreas": ["<short specific area to improve>", ...]}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;

  const { goal, answers } = await req.json().catch(() => ({}));
  const topic = typeof goal === "string" ? goal.trim().slice(0, 300) : "";
  if (!topic || !Array.isArray(answers) || answers.length === 0) {
    return Response.json({ error: "Topic and interview answers are required." }, { status: 400 });
  }

  const lines = answers.slice(0, 5).map((item, idx) => {
    const q = String(item?.question ?? "").slice(0, 400);
    if (item?.skipped) return `Q${idx + 1}: ${q}\nStatus: Skipped (0/10)`;
    const score = Number.isFinite(Number(item?.score)) ? Number(item.score) : 0;
    const fb = String(item?.feedback ?? "").slice(0, 500);
    const tr = String(item?.transcript ?? "").slice(0, 600);
    return `Q${idx + 1}: ${q}\nScore: ${score}/10\nAnswer transcript: ${tr}\nFeedback: ${fb}`;
  });

  try {
    const reply = await chat(
      SCORE_MODEL,
      [
        { role: "system", content: SUMMARY_PROMPT },
        {
          role: "user",
          content: `Interview topic: ${topic}\n\n${lines.join("\n\n")}`,
        },
      ],
      1024,
    );
    const parsed = parseJson(reply);
    if (!parsed || typeof parsed.summary !== "string" || !parsed.summary.trim()) {
      throw new Error(`Could not parse interview summary reply: ${reply}`);
    }
    const strengths = Array.isArray(parsed.strengths)
      ? parsed.strengths.filter((s) => typeof s === "string" && s.trim()).slice(0, 4)
      : [];
    const focusAreas = Array.isArray(parsed.focusAreas)
      ? parsed.focusAreas.filter((s) => typeof s === "string" && s.trim()).slice(0, 4)
      : [];
    return Response.json({
      summary: parsed.summary.trim(),
      strengths,
      focusAreas,
    });
  } catch (e) {
    console.error("[interview-summary]", e);
    return Response.json(
      { error: "Couldn’t generate the overall interview summary right now." },
      { status: 502 },
    );
  }
}
