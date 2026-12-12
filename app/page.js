"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import CountUp from "@/components/CountUp";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import RecordingFullscreen from "@/components/RecordingFullscreen";
import {
  ACCESS_KEY,
  EXAMPLE_GOALS,
  Icon,
  MAX_SECONDS,
  MIN_SECONDS,
  SILENCE_MS,
  accessHeader,
  enterFullscreen,
  exitFullscreen,
  grade,
  shortDate,
  toWav,
} from "@/lib/practice";

const HISTORY_KEY = "answer-scorer-history";
const GOAL_KEY = "answer-scorer-goal";
const HISTORY_LIMIT = 50; // ponytail: capped list in localStorage; move to a DB if attempts need to sync across devices

export default function Home() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState([]);
  const [goal, setGoal] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const startBtn = useRef(null);
  const [access, setAccess] = useState("checking"); // checking | open
  const [codeRequired, setCodeRequired] = useState(false);
  const [dialog, setDialog] = useState(null); // clear-history | sign-out | null

  const media = useRef(null);
  const tick = useRef(null);
  const meter = useRef(null);
  const abort = useRef(null);
  const audioCtx = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const stopBtn = useRef(null);
  const resultHeading = useRef(null);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY)) ?? []);
    } catch {
      localStorage.removeItem(HISTORY_KEY);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(GOAL_KEY));
      if (saved) {
        setGoal(saved.goal ?? "");
        setSuggestions(saved.suggestions ?? []);
      }
    } catch {
      localStorage.removeItem(GOAL_KEY);
    }
  }, []);

  useEffect(() => {
    const h = resultHeading.current;
    if (!result || !h) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    h.focus({ preventScroll: true });
  }, [result]);

  useEffect(() => {
    fetch("/api/access", { headers: accessHeader() })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/auth?next=/");
          return;
        }
        setCodeRequired(!!(await r.json().catch(() => null))?.required);
        setAccess("open");
      })
      .catch(() => setAccess("open"));
  }, [router]);

  useEffect(() => {
    if (access !== "open" || !matchMedia("(pointer: fine)").matches) return;
    const g = document.getElementById("goal");
    (g && !g.value ? g : document.getElementById("q"))?.focus({ preventScroll: true });
  }, [access]);

  useEffect(() => {
    if (!recording && !loading) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recording, loading]);

  useEffect(() => {
    return () => {
      cleanupMedia();
      exitFullscreen();
    };
  }, []);

  function cleanupMedia() {
    clearInterval(tick.current);
    cancelAnimationFrame(rafRef.current);
    if (media.current && media.current.state !== "inactive") {
      media.current.onstop = null;
      media.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtx.current && audioCtx.current.state !== "closed") {
      audioCtx.current.close().catch(() => {});
    }
    audioCtx.current = null;
  }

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
    setGoal(g);
    setSuggestions(list);
    localStorage.setItem(GOAL_KEY, JSON.stringify({ goal: g, suggestions: list }));
  }

  async function suggest(g = goal) {
    g = g.trim();
    if (!g) return;
    setGoal(g);
    setSuggesting(true);
    setSuggestError("");
    setStatus("Finding common questions…");
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: g }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/");
        return;
      }
      if (!res.ok || !data?.questions) {
        throw new Error(
          data?.error ?? "Couldn’t suggest questions right now. Try again, or type your own question below.",
        );
      }
      saveGoal(g, data.questions);
      setStatus(`${data.questions.length} questions suggested. Pick one to answer.`);
    } catch (e) {
      setSuggestError(e.message);
      setStatus("");
    } finally {
      setSuggesting(false);
    }
  }

  function signOut() {
    setDialog("sign-out");
  }

  function performSignOut() {
    cleanupMedia();
    abort.current?.abort();
    exitFullscreen();
    [ACCESS_KEY, HISTORY_KEY, GOAL_KEY].forEach((k) => localStorage.removeItem(k));
    setDialog(null);
    router.replace("/auth");
  }

  function pickQuestion(q) {
    setQuestion(q);
    setResult(null);
    setError("");
    setStatus("Question selected. Start recording when you’re ready.");
    setTimeout(() => startBtn.current?.focus(), 0);
  }

  function openAttempt(a) {
    setQuestion(a.question);
    setError("");
    setResult({ ...a, past: true });
  }

  async function submitAudio(blob, activeQuestion, activeGoal) {
    setLoading(true);
    setLoadingText("Transcribing and scoring your answer…");
    setError("");
    setStatus("Transcribing and scoring your answer…");
    abort.current = new AbortController();
    try {
      const form = new FormData();
      form.append("question", activeQuestion);
      form.append("goal", activeGoal);
      form.append("audio", blob, "answer.wav");
      const res = await fetch("/api/score", {
        method: "POST",
        body: form,
        headers: accessHeader(),
        signal: abort.current.signal,
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/");
        return;
      }
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Something went wrong while scoring. Please try recording again.");
      }
      const attempt = { ...data, question: activeQuestion, goal: activeGoal, id: Date.now() };
      setResult(attempt);
      setHistory((prev) => {
        const next = [attempt, ...prev].slice(0, HISTORY_LIMIT);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
      setStatus(`Scored ${data.score} out of 10.`);
    } catch (e) {
      if (e.name === "AbortError") {
        setStatus("Scoring cancelled.");
      } else {
        setError(e.message);
        setStatus("");
      }
    } finally {
      setLoading(false);
      setLoadingText("");
    }
  }

  async function start() {
    setError("");
    setElapsed(0);
    setQuiet(false);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError(
        "Microphone access was blocked. Allow it from the icon in the address bar, then press Start recording again.",
      );
    }
    streamRef.current = stream;

    const activeQuestion = question;
    const activeGoal = goal;

    const ac = new AudioContext();
    audioCtx.current = ac;
    const analyser = ac.createAnalyser();
    analyser.fftSize = 512;
    ac.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    let lastSound = performance.now();
    let isQuiet = false;
    const draw = () => {
      analyser.getByteTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / buf.length);
      if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, rms * 4)})`;
      const now = performance.now();
      if (rms > 0.01) lastSound = now;
      const q = now - lastSound > SILENCE_MS;
      if (q !== isQuiet) {
        isQuiet = q;
        setQuiet(q);
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    draw();

    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      cancelAnimationFrame(rafRef.current);
      if (ac.state !== "closed") ac.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      try {
        const wav = await toWav(new Blob(chunks, { type: rec.mimeType }));
        if (wav.seconds <= MIN_SECONDS) {
          setLoading(false);
          setLoadingText("");
          setError(
            `Your recording was too short (${Math.max(1, Math.floor(wav.seconds))}s). Speak for more than ${MIN_SECONDS} seconds so we can score it.`,
          );
          setStatus(`Recording was too short. Speak for more than ${MIN_SECONDS} seconds.`);
          return;
        }
        await submitAudio(wav.blob, activeQuestion, activeGoal);
      } catch {
        setLoading(false);
        setLoadingText("");
        setError("The recording couldn’t be processed. Please record again.");
      }
    };

    media.current = rec;
    rec.start();
    setRecording(true);
    setStatus("Recording started.");
    enterFullscreen();

    const startedAt = Date.now();
    tick.current = setInterval(() => {
      const s = (Date.now() - startedAt) / 1000;
      setElapsed(Math.min(s, MAX_SECONDS));
      if (s >= MAX_SECONDS) stop();
    }, 200);
  }

  function stop() {
    clearInterval(tick.current);
    exitFullscreen();
    setRecording(false);
    setQuiet(false);
    setLoading(true);
    setLoadingText("Checking recording…");
    if (media.current && media.current.state !== "inactive") {
      media.current.stop();
    } else {
      setLoading(false);
      setLoadingText("");
    }
  }

  function reset() {
    setQuestion("");
    setResult(null);
    setError("");
    setElapsed(0);
    setStatus("");
  }

  const hasQuestion = question.trim().length > 0;
  const locked = recording || loading;
  const [tone, label] = result ? grade(result.score) : [];
  const previousBest = result
    ? Math.max(-1, ...history.filter((a) => a.question === result.question && a.id < result.id).map((a) => a.score))
    : -1;
  const resultTitle = result?.past
    ? `Attempt from ${shortDate(result.id)}`
    : loading
      ? "Previous attempt"
      : "Result";

  if (access !== "open") {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <TopBar mode="single" />
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Checking access…</p>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="page">
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      <TopBar mode="single" codeRequired={codeRequired} onSignOut={signOut} signOutDisabled={recording || loading} />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />Free</span>
          <span className="benefit-item"><span className="benefit-dot" />No login</span>
          <span className="benefit-item"><span className="benefit-dot" />Honest AI feedback</span>
        </div>
        <h1 translate="no">
          Practice <span>Room.</span>
        </h1>
        <p>
          Practise speaking your answers out loud. Say what you’re preparing for, pick a question, and get an honest
          score with feedback.
        </p>
      </header>

      <section className="card" aria-labelledby="g-title">
        <h2 id="g-title">
          <label htmlFor="goal">What are you preparing for?</label>
        </h2>
        <p className="hint" id="g-hint">
          This gives the AI context for the questions it suggests and how it scores you.
        </p>
        <form
          className="goal-row"
          onSubmit={(e) => {
            e.preventDefault();
            suggest();
          }}
        >
          <input
            id="goal"
            name="goal"
            type="text"
            autoComplete="off"
            aria-describedby="g-hint"
            value={goal}
            disabled={suggesting || locked}
            maxLength={300}
            onChange={(e) => saveGoal(e.target.value, suggestions)}
            placeholder="e.g. A .NET developer interview…"
          />
          <button className="btn primary" type="submit" disabled={!goal.trim() || suggesting || locked}>
            {suggesting ? "Suggesting…" : suggestions.length ? "Suggest new questions" : "Suggest questions"}
          </button>
        </form>
        {!goal.trim() && (
          <div className="row examples">
            <span className="meta">Try:</span>
            {EXAMPLE_GOALS.map((x) => (
              <button
                key={x}
                type="button"
                className="btn small"
                onClick={() => suggest(x)}
                disabled={suggesting || locked}
              >
                {x}
              </button>
            ))}
          </div>
        )}
        {suggestError && (
          <p className="status warn status-spaced" role="alert">
            {suggestError}
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="section">
            <h3>Common questions</h3>
            <ul className="suggestions">
              {suggestions.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    aria-pressed={question === q}
                    onClick={() => pickQuestion(q)}
                    disabled={locked}
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="q-title">
        <h2 id="q-title">
          <label htmlFor="q">Question</label>
        </h2>
        <p className="hint" id="q-hint">
          Pick one above, or type your own the way you expect to hear it.
        </p>
        <textarea
          id="q"
          name="question"
          autoComplete="off"
          rows={3}
          aria-describedby="q-hint"
          value={question}
          disabled={locked}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Explain the difference between a class and an object…"
        />
      </section>

      <section className="card" aria-labelledby="a-title">
        <h2 id="a-title">Your answer</h2>
        <div className="row">
          <button
            type="button"
            ref={startBtn}
            className="btn primary"
            onClick={start}
            disabled={!hasQuestion || locked}
          >
            {Icon.mic}Start recording
          </button>
          <p className="meta">
            {hasQuestion
              ? `Opens full screen. Speak for more than ${MIN_SECONDS}s (up to 2 minutes); stopping submits automatically.`
              : "Pick or type a question first."}
          </p>
        </div>
      </section>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>{loadingText || "Transcribing and scoring your answer…"}</p>
          <button type="button" className="btn small" onClick={() => abort.current?.abort()}>
            Cancel
          </button>
        </section>
      )}

      {result && (
        <section className={`card ${tone}`} aria-labelledby="r-title">
          <div className="result-head">
            <h2 id="r-title" ref={resultHeading} tabIndex={-1}>
              {resultTitle}
            </h2>
            {result.past && <p className="meta">{result.question}</p>}
          </div>

          <div className="score">
            <span className="score-num">
              <CountUp key={result.id} to={result.score} duration={0.7} easing="expo" trigger="load" />
              <small> / 10</small>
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
              <ul>
                {result.improvements.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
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
              <button type="button" className="btn" onClick={reset}>
                New question
              </button>
            </div>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="card" aria-labelledby="h-title">
          <div className="history-head">
            <h2 id="h-title">Past attempts</h2>
            <button type="button" className="btn small" onClick={clearHistory}>
              Clear history
            </button>
          </div>
          <ul className="history">
            {history.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => openAttempt(a)}
                  aria-label={`${a.question}, scored ${a.score} out of 10, ${shortDate(a.id)}`}
                >
                  <span className={`badge ${grade(a.score)[0]}`} aria-hidden="true">
                    {a.score}
                  </span>
                  <span className="history-q" aria-hidden="true">
                    {a.question}
                  </span>
                  <span className="history-date" aria-hidden="true">
                    {shortDate(a.id)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RecordingFullscreen
        open={recording}
        topic={goal}
        question={question}
        elapsed={elapsed}
        quiet={quiet}
        meterRef={meter}
        stopBtnRef={stopBtn}
        onStop={stop}
      />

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
