import { ROUTE_BUDGET_MS, chat, missingApiKey, parseJson, str } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60; // two model calls can take a while on a cold start

const TRANSCRIBE_MODEL = process.env.NVIDIA_TRANSCRIBE_MODEL || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const SCORE_MODEL = process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";

const SCORE_PROMPT = `You are an experienced interviewer and communication coach. Grade the candidate's spoken answer (a transcript, so ignore filler words) to the question.
Score from 0 to 10 for correctness, completeness and clarity of communication. If the candidate's goal is given, judge the answer the way an interviewer for that goal would. Also write the ideal answer you would expect.
Reply with ONLY JSON:
{"score": <0-10 number>, "feedback": "<2-4 sentences>", "improvements": ["<short tip>", ...], "modelAnswer": "<ideal answer, under 200 words>"}`;

// Anything the page renders must have the right type, or React crashes on it (and again on every reload from history).
function toResult(reply) {
  const r = parseJson(reply);
  const score = parseFloat(String(r?.score)); // tolerates "7" and "7/10"
  const feedback = str(r?.feedback, 2000);
  if (!Number.isFinite(score) || !feedback) return null;
  const tips = Array.isArray(r.improvements) ? r.improvements : typeof r.improvements === "string" ? [r.improvements] : [];
  return {
    score: Math.round(Math.max(0, Math.min(10, score)) * 10) / 10,
    feedback,
    improvements: tips.map((t) => str(t, 400)).filter(Boolean).slice(0, 6),
    modelAnswer: str(r.modelAnswer, 3000),
  };
}

// On a silent recording the audio model tends to echo the question it was given as context.
const words = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function noSpeech(transcript, question) {
  const t = words(transcript || "");
  return !t || t.includes("no speech") || words(question).includes(t);
}

export async function POST(req) {
  const deadline = Date.now() + ROUTE_BUDGET_MS; // shared by both model calls
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "The recording didn’t upload properly. Please record again." }, { status: 400 });
  const question = str(form.get("question"), 1000);
  const goal = str(form.get("goal"), 800);
  const audio = form.get("audio");
  if (!question || typeof audio?.arrayBuffer !== "function" || !audio.size) {
    return Response.json({ error: "Question and recording are required." }, { status: 400 });
  }

  const context = goal ? `The speaker is preparing for: ${goal}. ` : "";

  try {
    // 1. Audio model transcribes. The goal and question are given as context so domain words
    //    ("class", "thread", "SQL") are not misheard as everyday ones ("glass").
    const b64 = Buffer.from(await audio.arrayBuffer()).toString("base64");
    const transcript = await chat(TRANSCRIBE_MODEL, [{
      role: "user",
      content: [
        { type: "text", text: `${context}They are answering this question: "${question}". Transcribe the audio verbatim, using the correct terms for that topic. Output only the transcript. If nobody speaks, output exactly NO_SPEECH and never write the question itself.` },
        { type: "input_audio", input_audio: { data: b64, format: "wav" } },
      ],
    }], 2048, { parse: (t) => t, deadline });
    if (noSpeech(transcript, question)) return Response.json({ error: "No speech was heard in the recording. Check your microphone and record again." }, { status: 422 });

    // 2. Large reasoning model scores it and writes a model answer.
    const result = await chat(SCORE_MODEL, [
      { role: "system", content: SCORE_PROMPT },
      { role: "user", content: `${goal ? `Candidate's goal: ${goal}\n\n` : ""}Question: ${question}\n\nCandidate's answer: ${transcript}` },
    ], 2048, { parse: toResult, deadline });

    return Response.json({ transcript, ...result });
  } catch (e) {
    // Details stay in the server log; the user gets a plain message and a next step.
    console.error("[score]", e);
    return Response.json(
      { error: "The scoring service didn’t respond properly. Please record your answer again." },
      { status: 502 },
    );
  }
}
