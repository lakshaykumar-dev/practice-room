import { chat, missingApiKey, parseJson } from "@/lib/nvidia";
import { denied } from "@/lib/access";

export const maxDuration = 60; // two model calls can take a while on a cold start

const TRANSCRIBE_MODEL = process.env.NVIDIA_TRANSCRIBE_MODEL || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const SCORE_MODEL = process.env.NVIDIA_SCORE_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";

const SCORE_PROMPT = `You are an experienced interviewer and communication coach. Grade the candidate's spoken answer (a transcript, so ignore filler words) to the question.
Score from 0 to 10 for correctness, completeness and clarity of communication. If the candidate's goal is given, judge the answer the way an interviewer for that goal would. Also write the ideal answer you would expect.
Reply with ONLY JSON:
{"score": <0-10 number>, "feedback": "<2-4 sentences>", "improvements": ["<short tip>", ...], "modelAnswer": "<ideal answer, under 200 words>"}`;

export async function POST(req) {
  const blocked = denied(req);
  if (blocked) return blocked;
  const noKey = missingApiKey();
  if (noKey) return noKey;
  const form = await req.formData();
  const question = form.get("question")?.trim().slice(0, 1000);
  const goal = form.get("goal")?.trim().slice(0, 800);
  const audio = form.get("audio");
  if (!question || !audio?.size) {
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
        { type: "text", text: `${context}They are answering this question: "${question}". Transcribe the audio verbatim, using the correct terms for that topic. Output only the transcript.` },
        { type: "input_audio", input_audio: { data: b64, format: "wav" } },
      ],
    }], 2048);
    if (!transcript) return Response.json({ error: "No speech was heard in the recording. Check your microphone and record again." }, { status: 422 });

    // 2. Large reasoning model scores it and writes a model answer.
    const reply = await chat(SCORE_MODEL, [
      { role: "system", content: SCORE_PROMPT },
      { role: "user", content: `${goal ? `Candidate's goal: ${goal}\n\n` : ""}Question: ${question}\n\nCandidate's answer: ${transcript}` },
    ], 2048);
    const result = parseJson(reply);
    if (result) result.score = Math.max(0, Math.min(10, Number(result.score)));
    if (!Number.isFinite(result?.score)) throw new Error(`Could not parse scoring reply: ${reply}`);

    return Response.json({ transcript, ...result });
  } catch (e) {
    // Details stay in the server log; the user gets a plain message and a next step.
    console.error("[score]", e);
    return Response.json(
      { error: "The scoring service didn’t respond properly. Your recording is kept, so submit it again." },
      { status: 502 },
    );
  }
}
