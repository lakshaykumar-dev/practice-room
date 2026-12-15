"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CountUp from "@/components/CountUp";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import RecordingFullscreen from "@/components/RecordingFullscreen";
import {
  ACCESS_KEY,
  GOAL_KEY,
  HISTORY_KEY,
  HISTORY_LIMIT,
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

export default function PracticePage() {
  const router = useRouter();
  const [access, setAccess] = useState("checking"); // checking | open
  const [codeRequired, setCodeRequired] = useState(false);

  const [contextReady, setContextReady] = useState(false);
  const [context, setContext] = useState("");
  const [rawGoal, setRawGoal] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");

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
  const [dialog, setDialog] = useState(null); // clear-history | sign-out | confirm-record | null

  const media = useRef(null);
  const tick = useRef(null);
  const meter = useRef(null);
  const abort = useRef(null);
  const audioCtx = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const stoppingRef = useRef(false);
  const startBtn = useRef(null);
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
      const savedContext = (saved?.context ?? saved?.goal ?? "").trim();
      if (!savedContext) {
        router.replace("/");
        return;
      }
      setContext(savedContext);
      setRawGoal((saved?.rawGoal ?? "").trim());
      setSuggestions(Array.isArray(saved?.suggestions) ? saved.suggestions : []);
      setContextReady(true);
    } catch {
      localStorage.removeItem(GOAL_KEY);
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    fetch("/api/access", { headers: accessHeader() })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace("/auth?next=/practice");
          return;
        }
        setCodeRequired(!!(await r.json().catch(() => null))?.required);
        setAccess("open");
      })
      .catch(() => setAccess("open"));
  }, [router]);

  useEffect(() => {
    if (access !== "open" || !contextReady || !matchMedia("(pointer: fine)").matches) return;
    document.getElementById("q")?.focus({ preventScroll: true });
  }, [access, contextReady]);

  useEffect(() => {
    const h = resultHeading.current;
    if (!result || !h) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    h.focus({ preventScroll: true });
  }, [result]);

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

  function performClearHistory() {
    setHistory([]);
    localStorage.setItem(HISTORY_KEY, JSON.stringify([]));
    setDialog(null);
  }

  function performSignOut() {
    cleanupMedia();
    abort.current?.abort();
    exitFullscreen();
    [ACCESS_KEY, HISTORY_KEY, GOAL_KEY].forEach((k) => localStorage.removeItem(k));
    setDialog(null);
    router.replace("/auth");
  }

  async function generateSuggestions() {
    if (!context) return;
    setSuggesting(true);
    setSuggestError("");
    setStatus("Generating suggested questions from your context…");
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: context }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/practice");
        return;
      }
      if (!res.ok || !data?.questions?.length) {
        throw new Error(data?.error ?? "Couldn’t suggest questions right now. Try again, or type your own above.");
      }
      setSuggestions(data.questions);
      localStorage.setItem(
        GOAL_KEY,
        JSON.stringify({ rawGoal, context, goal: context, suggestions: data.questions }),
      );
      setStatus(`${data.questions.length} questions suggested. Pick one to answer.`);
    } catch (e) {
      setSuggestError(e.message);
      setStatus("");
    } finally {
      setSuggesting(false);
    }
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

  async function submitAudio(blob, activeQuestion, activeContext) {
    setLoading(true);
    setLoadingText("Transcribing and scoring your answer…");
    setError("");
    setStatus("Transcribing and scoring your answer…");
    abort.current = new AbortController();
    try {
      const form = new FormData();
      form.append("question", activeQuestion);
      form.append("goal", activeContext);
      form.append("audio", blob, "answer.wav");
      const res = await fetch("/api/score", {
        method: "POST",
        body: form,
        headers: accessHeader(),
        signal: abort.current.signal,
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/practice");
        return;
      }
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Something went wrong while scoring. Please record your answer again.");
      }
      const attempt = { ...data, question: activeQuestion, goal: activeContext, id: Date.now() };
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
    stoppingRef.current = false;
    setError("");
    setElapsed(0);
    setQuiet(false);
    enterFullscreen();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      exitFullscreen();
      return setError(
        "Microphone access was blocked. Allow it from the icon in the address bar, then press Start recording again.",
      );
    }
    streamRef.current = stream;

    const activeQuestion = question;
    const activeContext = context;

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
        await submitAudio(wav.blob, activeQuestion, activeContext);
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

    const startedAt = Date.now();
    tick.current = setInterval(() => {
      const s = (Date.now() - startedAt) / 1000;
      setElapsed(Math.min(s, MAX_SECONDS));
      if (s >= MAX_SECONDS) stop();
    }, 200);
  }

  function stop() {
    stoppingRef.current = true;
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

  const abortOnFullscreenExit = useCallback(() => {
    if (stoppingRef.current) return;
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
    setRecording(false);
    setQuiet(false);
    setElapsed(0);
    setLoading(false);
    setLoadingText("");
    setError("Recording stopped because you exited full-screen mode. No answer was saved.");
    setStatus("Recording stopped with no answer because full-screen mode was exited.");
  }, []);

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

  if (access !== "open" || !contextReady) {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <TopBar mode="single" />
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Loading your practice room…</p>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="page">
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      <TopBar
        mode="single"
        codeRequired={codeRequired}
        onSignOut={() => setDialog("sign-out")}
        signOutDisabled={recording || loading}
      />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />Context ready</span>
          <span className="benefit-item"><span className="benefit-dot" />Spoken answer</span>
          <span className="benefit-item"><span className="benefit-dot" />Honest AI feedback</span>
        </div>
        <h1 translate="no">
          Answer <span>Practice.</span>
        </h1>
        <p>Type your own question or generate suggestions from your context, then speak your answer out loud.</p>
      </header>

      <section className="card" aria-labelledby="ctx-title">
        <div className="history-head">
          <h2 id="ctx-title">Your preparation context</h2>
          <Link href="/" className="btn small">
            Change details
          </Link>
        </div>
        <p className="context-copy">{context}</p>
      </section>

      <section className="card" aria-labelledby="q-title">
        <h2 id="q-title">
          <label htmlFor="q">Question</label>
        </h2>
        <p className="hint" id="q-hint">
          Type the question you want to practise out loud, or generate suggestions below.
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

        <div className="section suggest-prompt">
          <p className="suggest-ask">
            Do you want us to generate some suggested questions based on your provided details?
          </p>
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={generateSuggestions}
              disabled={suggesting || locked}
            >
              {suggesting
                ? "Generating questions…"
                : suggestions.length > 0
                  ? "Generate new suggestions"
                  : "Generate suggested questions"}
            </button>
          </div>
          {suggestError && (
            <p className="status warn status-spaced" role="alert">
              {suggestError}
            </p>
          )}
          {suggestions.length > 0 && (
            <ul className="suggestions status-spaced">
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
          )}
        </div>
      </section>

      <section className="card" aria-labelledby="a-title">
        <h2 id="a-title">Your answer</h2>
        <div className="row">
          <button
            type="button"
            ref={startBtn}
            className="btn primary"
            onClick={() => setDialog("confirm-record")}
            disabled={!hasQuestion || locked}
          >
            {Icon.mic}Start recording
          </button>
          <p className="meta">
            {hasQuestion
              ? `Opens full screen. Speak for more than ${MIN_SECONDS}s (up to 2 minutes); stopping submits automatically.`
              : "Type or pick a question first."}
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
            <button type="button" className="btn small" onClick={() => setDialog("clear-history")}>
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
        topic={context}
        question={question}
        elapsed={elapsed}
        quiet={quiet}
        meterRef={meter}
        stopBtnRef={stopBtn}
        onStop={stop}
        onFullscreenExit={abortOnFullscreenExit}
      />

      <ConfirmDialog
        open={dialog === "confirm-record"}
        title="Are you prepared to answer?"
        message="Your screen will go into full-screen mode so you can answer honestly without distractions. If you exit full-screen mode before clicking Stop, recording will stop with no answer saved."
        confirmLabel="Yes, proceed"
        cancelLabel="No"
        onConfirm={() => {
          setDialog(null);
          start();
        }}
        onCancel={() => setDialog(null)}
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
