export const MAX_SECONDS = 120;
export const MIN_SECONDS = 5;
export const RADIUS = 52;
export const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
export const SILENCE_MS = 4000;
export const ACCESS_KEY = "practice-room-access-code";
export const HISTORY_KEY = "answer-scorer-history";
export const GOAL_KEY = "answer-scorer-goal";
export const HISTORY_LIMIT = 50;
export const INTERVIEW_HISTORY_KEY = "practice-room-interviews";
export const INTERVIEW_HISTORY_LIMIT = 20;
export const PENDING_INTERVIEW_KEY = "practice-room-pending-interview";
export const EXAMPLE_GOALS = [
  "A .NET developer interview",
  "Management and leadership questions",
  "A product manager interview",
  "Speaking more clearly in meetings",
];

export async function enterFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen API can be blocked or unsupported (e.g. iOS Safari); fixed overlay still covers viewport.
  }
}

export async function exitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore if already exited.
  }
}

export const accessHeader = () => ({
  "x-access-code": localStorage.getItem(ACCESS_KEY) ?? "",
});

// Browser records webm/ogg; decode it and re-encode as 16 kHz mono 16-bit WAV for the audio model.
export async function toWav(blob) {
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return { blob: new Blob([view], { type: "audio/wav" }), seconds: decoded.duration };
}

export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export const shortDate = (ms) =>
  new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function grade(score) {
  if (score >= 8) return ["good", "Strong answer"];
  if (score >= 5) return ["ok", "Partly there"];
  return ["bad", "Needs work"];
}

export function interviewGrade(score) {
  if (score >= 8) return ["good", "Strong interview"];
  if (score >= 5) return ["ok", "Partly there"];
  return ["bad", "Needs work"];
}

export const Icon = {
  mic: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  ),
  stop: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  ),
  redo: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
    </svg>
  ),
  send: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
};
