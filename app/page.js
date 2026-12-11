"use client";
import { useEffect, useRef, useState } from "react";
import CountUp from "@/components/CountUp";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";

const MAX_SECONDS = 120;
const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SILENCE_MS = 4000;
const HISTORY_KEY = "answer-scorer-history";
const GOAL_KEY = "answer-scorer-goal";
const ACCESS_KEY = "practice-room-access-code";
const accessHeader = () => ({ "x-access-code": localStorage.getItem(ACCESS_KEY) ?? "" });
const EXAMPLE_GOALS = ["A .NET developer interview", "Management and leadership questions", "A product manager interview", "Speaking more clearly in meetings"];
const HISTORY_LIMIT = 50; // ponytail: capped list in localStorage; move to a DB if attempts need to sync across devices

// Browser records webm/ogg; decode it and re-encode as 16 kHz mono 16-bit WAV for the audio model.
async function toWav(blob) {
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
  str(0, "RIFF"); view.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, "data"); view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return { blob: new Blob([view], { type: "audio/wav" }), seconds: decoded.duration };
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const shortDate = (ms) =>
  new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

const Icon = {
  mic: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>,
  stop: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>,
  redo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
};

function grade(score) {
  if (score >= 8) return ["good", "Strong answer"];
  if (score >= 5) return ["ok", "Partly there"];
  return ["bad", "Needs work"];
}

export default function Home() {
  const [question, setQuestion] = useState("");
  const [audio, setAudio] = useState(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState([]);
  const [goal, setGoal] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const startBtn = useRef(null);
  const [access, setAccess] = useState("checking"); // checking | locked | open
  const [codeRequired, setCodeRequired] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [checkingCode, setCheckingCode] = useState(false);
  const [dialog, setDialog] = useState(null); // clear-history | sign-out | null
  const media = useRef(null);
  const tick = useRef(null);
  const meter = useRef(null);
  const abort = useRef(null);
  const stopBtn = useRef(null);
  const submitBtn = useRef(null);
  const resultHeading = useRef(null);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY)) ?? []);
    } catch {
      localStorage.removeItem(HISTORY_KEY);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(GOAL_KEY));
      if (saved) { setGoal(saved.goal ?? ""); setSuggestions(saved.suggestions ?? []); }
    } catch {
      localStorage.removeItem(GOAL_KEY);
    }
  }, []);

  // Move focus to the control the user needs next, so keyboard users don’t land on <body>.
  useEffect(() => { if (recording) stopBtn.current?.focus(); }, [recording]);
  useEffect(() => { if (audio) submitBtn.current?.focus(); }, [audio]);
  useEffect(() => {
    const h = resultHeading.current;
    if (!result || !h) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    h.focus({ preventScroll: true });
  }, [result]);

  // Ask the server whether this browser may use the app before showing it.
  useEffect(() => {
    fetch("/api/access", { headers: accessHeader() })
      .then(async (r) => {
        if (r.status === 401) return setAccess("locked");
        setCodeRequired(!!(await r.json().catch(() => null))?.required);
        setAccess("open");
      })
      .catch(() => setAccess("open")); // offline etc.: the real requests will report the problem
  }, []);

  // Put the cursor in the first empty field on desktop only; on phones it would pop the keyboard.
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    if (access === "locked") {
      document.getElementById("code")?.focus({ preventScroll: true });
      return;
    }
    if (access !== "open") return;
    const g = document.getElementById("goal");
    (g && !g.value ? g : document.getElementById("q"))?.focus({ preventScroll: true });
  }, [access]);

  // Warn before leaving mid-recording or mid-scoring.
  useEffect(() => {
    if (!recording && !loading) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recording, loading]);

  function saveHistory(list) {
    setHistory(list);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  }

  function clearHistory() {
    setDialog("clear-history");
  }

  function performClearHistory() {
    saveHistory([]);
    setDialog(null);
  }

  function saveGoal(g, list) {
    setGoal(g); setSuggestions(list);
    localStorage.setItem(GOAL_KEY, JSON.stringify({ goal: g, suggestions: list }));
  }

  async function suggest(g = goal) {
    g = g.trim();
    if (!g) return;
    setGoal(g); setSuggesting(true); setSuggestError("");
    setStatus("Finding common questions…");
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: g }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) setAccess("locked");
      if (!res.ok || !data?.questions) throw new Error(data?.error ?? "Couldn’t suggest questions right now. Try again, or type your own question below.");
      saveGoal(g, data.questions);
      setStatus(`${data.questions.length} questions suggested. Pick one to answer.`);
    } catch (e) {
      setSuggestError(e.message);
      setStatus("");
    } finally {
      setSuggesting(false);
    }
  }

  // For shared computers: forget the code and this person's practice data, back to the code screen.
  function signOut() {
    setDialog("sign-out");
  }

  function performSignOut() {
    [ACCESS_KEY, HISTORY_KEY, GOAL_KEY].forEach((k) => localStorage.removeItem(k));
    setHistory([]); setGoal(""); setSuggestions([]); setQuestion(""); setAudio(null); setResult(null);
    setError(""); setSuggestError(""); setStatus("");
    setCodeInput(""); setCodeError(""); setDialog(null); setAccess("locked");
    window.scrollTo(0, 0);
  }

  async function saveCode(e) {
    e.preventDefault();
    const code = codeInput.trim();
    setCheckingCode(true); setCodeError("");
    try {
      const res = await fetch("/api/access", { headers: { "x-access-code": code } });
      if (res.status === 401) return setCodeError("That code isn\u2019t right. Check it and try again.");
      if (!res.ok) throw new Error();
      localStorage.setItem(ACCESS_KEY, code);
      setAccess("open"); setCodeRequired(true); setCodeInput(""); setError(""); setSuggestError("");
      setStatus("Access code accepted.");
    } catch {
      setCodeError("Couldn\u2019t check the code. Check your connection and try again.");
    } finally {
      setCheckingCode(false);
    }
  }

  function pickQuestion(q) {
    setQuestion(q); setResult(null); setError("");
    setStatus("Question selected. Start recording when you’re ready.");
    setTimeout(() => startBtn.current?.focus(), 0);
  }

  function openAttempt(a) {
    setQuestion(a.question); setAudio(null); setError("");
    setResult({ ...a, past: true });
  }

  async function start() {
    setError(""); setAudio(null); setElapsed(0); setQuiet(false);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError("Microphone access was blocked. Allow it from the icon in the address bar, then press Start recording again.");
    }

    // Live input level, plus a warning if the mic hears nothing for a few seconds.
    const ac = new AudioContext();
    const analyser = ac.createAnalyser();
    analyser.fftSize = 512;
    ac.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    let raf;
    let lastSound = performance.now();
    let isQuiet = false;
    const draw = () => {
      analyser.getByteTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / buf.length);
      if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, rms * 4)})`;
      const now = performance.now();
      if (rms > 0.01) lastSound = now;
      const q = now - lastSound > SILENCE_MS;
      if (q !== isQuiet) { isQuiet = q; setQuiet(q); }
      raf = requestAnimationFrame(draw);
    };
    draw();

    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      cancelAnimationFrame(raf);
      ac.close();
      stream.getTracks().forEach((t) => t.stop());
      try {
        const wav = await toWav(new Blob(chunks, { type: rec.mimeType }));
        setAudio({ ...wav, url: URL.createObjectURL(wav.blob) });
        setStatus(`Recorded ${fmt(wav.seconds)}. Ready to submit.`);
      } catch {
        setError("The recording couldn’t be processed. Record again.");
      }
    };
    media.current = rec;
    rec.start();
    setRecording(true);
    setStatus("Recording started.");

    const startedAt = Date.now();
    tick.current = setInterval(() => {
      const s = (Date.now() - startedAt) / 1000;
      setElapsed(Math.min(s, MAX_SECONDS));
      if (s >= MAX_SECONDS) stop();
    }, 200);
  }

  function stop() {
    clearInterval(tick.current);
    if (media.current?.state !== "inactive") media.current.stop();
    setRecording(false);
    setQuiet(false);
  }

  async function submit() {
    // The previous result stays on screen until the new one arrives.
    setLoading(true); setError("");
    setStatus("Transcribing and scoring your answer…");
    abort.current = new AbortController();
    try {
      const form = new FormData();
      form.append("question", question);
      form.append("goal", goal);
      form.append("audio", audio.blob, "answer.wav");
      const res = await fetch("/api/score", { method: "POST", body: form, headers: accessHeader(), signal: abort.current.signal });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) setAccess("locked");
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Something went wrong while scoring. Your recording is kept, so submit it again.");
      }
      const attempt = { ...data, question, goal, id: Date.now() };
      setResult(attempt);
      setAudio(null); // scored; "Record again" starts the next attempt
      saveHistory([attempt, ...history].slice(0, HISTORY_LIMIT));
      setStatus(`Scored ${data.score} out of 10.`);
    } catch (e) {
      if (e.name === "AbortError") {
        setStatus("Scoring cancelled. Your recording is kept.");
      } else {
        setError(e.message);
        setStatus("");
      }
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setQuestion(""); setAudio(null); setResult(null); setError(""); setElapsed(0); setStatus("");
  }

  const remaining = MAX_SECONDS - elapsed;
  const hasQuestion = question.trim().length > 0;
  const locked = recording || loading || !!audio;
  const [tone, label] = result ? grade(result.score) : [];
  const previousBest = result
    ? Math.max(-1, ...history.filter((a) => a.question === result.question && a.id < result.id).map((a) => a.score))
    : -1;
  const resultTitle = result?.past
    ? `Attempt from ${shortDate(result.id)}`
    : recording || audio || loading ? "Previous attempt" : "Result";

  if (access !== "open") {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <TopBar mode="single" />
        <header className="header">
          <div className="benefit-pill" aria-hidden="true">
            <span className="benefit-item"><span className="benefit-dot" />Free</span>
            <span className="benefit-item"><span className="benefit-dot" />No login</span>
            <span className="benefit-item"><span className="benefit-dot" />Honest AI feedback</span>
          </div>
          <h1 translate="no">Practice <span>Room.</span></h1>
          <p>Practise speaking your answers out loud. Say what you’re preparing for, pick a question, and get an honest score with feedback.</p>
        </header>

        {access === "locked" && (
          <section className="card" aria-labelledby="c-title">
            <h2 id="c-title"><label htmlFor="code">Enter access code</label></h2>
            <p className="hint" id="c-hint">This Practice Room is private. Enter the code you were given; it’s saved in this browser so you only do this once.</p>
            <form className="goal-row" onSubmit={saveCode}>
              <input id="code" name="access-code" type="password" autoComplete="off" spellCheck={false}
                aria-describedby={codeError ? "c-error" : "c-hint"} aria-invalid={!!codeError}
                value={codeInput} onChange={(e) => setCodeInput(e.target.value)} />
              <button className="btn primary" type="submit" disabled={!codeInput.trim() || checkingCode}>
                {checkingCode ? "Checking…" : "Continue"}
              </button>
            </form>
            {codeError && <p className="status warn status-spaced" id="c-error" role="alert">{codeError}</p>}
          </section>
        )}
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="page">
      <p className="sr-only" role="status" aria-live="polite">{status}</p>

      <TopBar mode="single" codeRequired={codeRequired} onSignOut={signOut} signOutDisabled={recording || loading} />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />Free</span>
          <span className="benefit-item"><span className="benefit-dot" />No login</span>
          <span className="benefit-item"><span className="benefit-dot" />Honest AI feedback</span>
        </div>
        <h1 translate="no">Practice <span>Room.</span></h1>
        <p>Practise speaking your answers out loud. Say what you’re preparing for, pick a question, and get an honest score with feedback.</p>
      </header>

      <section className="card" aria-labelledby="g-title">
        <h2 id="g-title"><label htmlFor="goal">What are you preparing for?</label></h2>
        <p className="hint" id="g-hint">This gives the AI context for the questions it suggests and how it scores you.</p>
        <form className="goal-row" onSubmit={(e) => { e.preventDefault(); suggest(); }}>
          <input id="goal" name="goal" type="text" autoComplete="off" aria-describedby="g-hint"
            value={goal} disabled={suggesting || locked} maxLength={300}
            onChange={(e) => saveGoal(e.target.value, suggestions)}
            placeholder="e.g. A .NET developer interview…" />
          <button className="btn primary" type="submit" disabled={!goal.trim() || suggesting || locked}>
            {suggesting ? "Suggesting…" : suggestions.length ? "Suggest new questions" : "Suggest questions"}
          </button>
        </form>
        {!goal.trim() && (
          <div className="row examples">
            <span className="meta">Try:</span>
            {EXAMPLE_GOALS.map((x) => (
              <button key={x} type="button" className="btn small" onClick={() => suggest(x)} disabled={suggesting}>{x}</button>
            ))}
          </div>
        )}
        {suggestError && <p className="status warn" role="alert">{suggestError}</p>}
        {suggestions.length > 0 && (
          <div className="section">
            <h3>Common questions</h3>
            <ul className="suggestions">
              {suggestions.map((q) => (
                <li key={q}>
                  <button type="button" aria-pressed={question === q} onClick={() => pickQuestion(q)} disabled={locked}>{q}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="q-title">
        <h2 id="q-title"><label htmlFor="q">Question</label></h2>
        <p className="hint" id="q-hint">Pick one above, or type your own the way you expect to hear it.</p>
        <textarea id="q" name="question" autoComplete="off" rows={3} aria-describedby="q-hint"
          value={question} disabled={locked}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Explain the difference between a class and an object…" />
        {audio && !loading && (
          <button type="button" className="link-btn" onClick={() => { setAudio(null); setStatus("Recording discarded."); }}>
            Change question (discards this recording)
          </button>
        )}
      </section>

      <section className="card" aria-labelledby="a-title">
        <h2 id="a-title">Your answer</h2>

        {recording || audio ? (
          <div className="recorder">
            <div className="timer" role="timer" aria-label={recording ? `${fmt(Math.ceil(remaining))} left` : `${fmt(audio.seconds)} recorded`}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="track" cx="60" cy="60" r={RADIUS} />
                <circle className="progress" cx="60" cy="60" r={RADIUS} strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={CIRCUMFERENCE * (1 - (recording ? elapsed : audio.seconds) / MAX_SECONDS)} />
              </svg>
              <div className="time" aria-hidden="true">
                <strong>{recording ? fmt(Math.ceil(remaining)) : fmt(audio.seconds)}</strong>
                <span>{recording ? (remaining <= 15 ? "time to wrap up" : "left") : "recorded"}</span>
              </div>
            </div>

            <div className="recorder-side">
              {recording ? (
                <>
                  <p className="status live"><span className="dot" />Recording</p>
                  <div className="meter" aria-hidden="true"><div ref={meter} /></div>
                  {quiet && <p className="status warn">We can’t hear anything. Check that the right microphone is selected and not muted.</p>}
                  <div className="row">
                    <button type="button" ref={stopBtn} className="btn primary" onClick={stop}>{Icon.stop}Stop recording</button>
                  </div>
                </>
              ) : (
                <>
                  <audio controls src={audio.url} aria-label="Play back your answer" />
                  <div className="row">
                    <button type="button" ref={submitBtn} className="btn primary" onClick={submit} disabled={loading}>
                      {Icon.send}Submit for scoring
                    </button>
                    <button type="button" className="btn" onClick={start} disabled={loading}>{Icon.redo}Record again</button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="row">
            <button type="button" ref={startBtn} className="btn primary" onClick={start} disabled={!hasQuestion}>{Icon.mic}Start recording</button>
            <p className="meta">{hasQuestion ? "Up to 2 minutes. It stops on its own." : "Pick or type a question first."}</p>
          </div>
        )}
      </section>

      {error && <p className="alert" role="alert">{error}</p>}

      {loading && (
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Transcribing and scoring your answer…</p>
          <button type="button" className="btn small" onClick={() => abort.current?.abort()}>Cancel</button>
        </section>
      )}

      {result && (
        <section className={`card ${tone}`} aria-labelledby="r-title">
          <div className="result-head">
            <h2 id="r-title" ref={resultHeading} tabIndex={-1}>{resultTitle}</h2>
            {result.past && <p className="meta">{result.question}</p>}
          </div>

          <div className="score">
            <span className="score-num">
              <CountUp key={result.id} to={result.score} duration={0.7} easing="expo" trigger="load" /><small> / 10</small>
            </span>
            <span className="verdict">{label}</span>
          </div>
          <p className="meta">
            Scored on correctness, completeness and clarity.
            {previousBest >= 0 && ` Your previous best on this question: ${previousBest} / 10.`}
          </p>

          <div className="section">
            <h3>Feedback</h3>
            <p>{result.feedback}</p>
          </div>

          {result.improvements?.length > 0 && (
            <div className="section">
              <h3>How to improve</h3>
              <ul>{result.improvements.map((tip, i) => <li key={i}>{tip}</li>)}</ul>
            </div>
          )}

          <div className="section">
            <h3>What you said</h3>
            <p className="transcript">{result.transcript}</p>
          </div>

          {result.modelAnswer && (
            <div className="section">
              <details>
                <summary>Show model answer</summary>
                <p>{result.modelAnswer}</p>
              </details>
            </div>
          )}

          {!recording && !loading && (
            <div className="section row">
              <button type="button" className="btn primary" onClick={start} disabled={!hasQuestion}>{Icon.redo}Record again</button>
              <button type="button" className="btn" onClick={reset}>New question</button>
            </div>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="card" aria-labelledby="h-title">
          <div className="history-head">
            <h2 id="h-title">Past attempts</h2>
            <button type="button" className="btn small" onClick={clearHistory}>Clear history</button>
          </div>
          <ul className="history">
            {history.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => openAttempt(a)} aria-label={`${a.question}, scored ${a.score} out of 10, ${shortDate(a.id)}`}>
                  <span className={`badge ${grade(a.score)[0]}`} aria-hidden="true">{a.score}</span>
                  <span className="history-q" aria-hidden="true">{a.question}</span>
                  <span className="history-date" aria-hidden="true">{shortDate(a.id)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={dialog === "clear-history"}
        title="Delete all past attempts?"
        message="This removes your saved practice history from this browser and can’t be undone."
        confirmLabel="Delete history"
        cancelLabel="Keep history"
        onConfirm={performClearHistory}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog === "sign-out"}
        title="Sign out on this browser?"
        message="This forgets your access code and clears your saved goal and practice history here so the next person starts fresh."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onConfirm={performSignOut}
        onCancel={() => setDialog(null)}
      />
    </main>
  );
}
