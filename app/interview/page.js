"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import CountUp from "@/components/CountUp";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  ACCESS_KEY,
  CIRCUMFERENCE,
  INTERVIEW_HISTORY_KEY,
  INTERVIEW_HISTORY_LIMIT,
  MAX_SECONDS,
  PENDING_INTERVIEW_KEY,
  RADIUS,
  SILENCE_MS,
  Icon,
  accessHeader,
  fmt,
  grade,
  interviewGrade,
  shortDate,
  toWav,
} from "@/lib/practice";

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

function InterviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicParam = (searchParams.get("topic") ?? "").trim();
  const idParam = (searchParams.get("id") ?? "").trim();

  const [access, setAccess] = useState("checking"); // checking | open
  const [codeRequired, setCodeRequired] = useState(false);

  const [phase, setPhase] = useState("preparing"); // preparing | interview | result
  const [topic, setTopic] = useState(topicParam);
  const [prepareError, setPrepareError] = useState("");

  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);

  const [audio, setAudio] = useState(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const [interviewResult, setInterviewResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [openItems, setOpenItems] = useState({});
  const [dialog, setDialog] = useState(null); // sign-out | end-interview | null
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState("");

  const media = useRef(null);
  const tick = useRef(null);
  const meter = useRef(null);
  const abort = useRef(null);
  const audioCtx = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const audioUrlRef = useRef(null);
  const startBtn = useRef(null);
  const stopBtn = useRef(null);
  const submitBtn = useRef(null);
  const resultHeading = useRef(null);

  const authRedirectTarget = idParam
    ? `/interview?id=${encodeURIComponent(idParam)}`
    : topicParam
      ? `/interview?topic=${encodeURIComponent(topicParam)}`
      : "/topic";

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(INTERVIEW_HISTORY_KEY)) ?? []);
    } catch {
      localStorage.removeItem(INTERVIEW_HISTORY_KEY);
    }
  }, []);

  useEffect(() => {
    fetch("/api/access", { headers: accessHeader() })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace(`/auth?next=${encodeURIComponent(authRedirectTarget)}`);
          return;
        }
        setCodeRequired(!!(await r.json().catch(() => null))?.required);
        setAccess("open");
      })
      .catch(() => setAccess("open"));
  }, [router, authRedirectTarget]);

  const loadQuestionsForTopic = useCallback(
    async (cleanTopic) => {
      setPrepareError("");
      setPhase("preparing");
      setTopic(cleanTopic);
      setStatus(`Preparing 5 interview questions for ${cleanTopic}…`);
      try {
        const res = await fetch("/api/questions", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...accessHeader() },
          body: JSON.stringify({ goal: cleanTopic }),
        });
        const data = await res.json().catch(() => null);
        if (data?.needsCode) {
          router.replace(`/auth?next=${encodeURIComponent(`/interview?topic=${encodeURIComponent(cleanTopic)}`)}`);
          return;
        }
        if (!res.ok || !data?.questions?.length) {
          throw new Error(data?.error ?? "Couldn’t start the interview right now. Please try again.");
        }
        setQuestions(data.questions.slice(0, 5));
        setCurrentIndex(0);
        setAnswers([]);
        replaceAudio(null);
        setElapsed(0);
        setQuiet(false);
        setInterviewResult(null);
        setPhase("interview");
        setStatus(`Interview started. Question 1 of ${Math.min(5, data.questions.length)}.`);
      } catch (e) {
        setPrepareError(e.message);
        setStatus("");
      }
    },
    [router],
  );

  useEffect(() => {
    if (access !== "open") return;

    if (idParam) {
      try {
        const saved = JSON.parse(localStorage.getItem(INTERVIEW_HISTORY_KEY)) ?? [];
        const match = saved.find((item) => String(item.id) === idParam);
        if (match) {
          setTopic(match.goal);
          setInterviewResult({ ...match, past: true });
          setOpenItems({ 0: true });
          setPhase("result");
          return;
        }
      } catch {
        // Fall through to /topic
      }
      router.replace("/topic");
      return;
    }

    if (!topicParam) {
      router.replace("/topic");
      return;
    }

    try {
      const pendingRaw = sessionStorage.getItem(PENDING_INTERVIEW_KEY);
      if (pendingRaw) {
        const pending = JSON.parse(pendingRaw);
        sessionStorage.removeItem(PENDING_INTERVIEW_KEY);
        if (pending?.topic === topicParam && Array.isArray(pending?.questions) && pending.questions.length > 0) {
          setTopic(pending.topic);
          setQuestions(pending.questions.slice(0, 5));
          setCurrentIndex(0);
          setAnswers([]);
          replaceAudio(null);
          setElapsed(0);
          setQuiet(false);
          setInterviewResult(null);
          setPhase("interview");
          setStatus(`Interview started. Question 1 of ${Math.min(5, pending.questions.length)}.`);
          return;
        }
      }
    } catch {
      sessionStorage.removeItem(PENDING_INTERVIEW_KEY);
    }

    loadQuestionsForTopic(topicParam);
  }, [access, idParam, topicParam, router, loadQuestionsForTopic]);

  useEffect(() => {
    if (recording) stopBtn.current?.focus();
  }, [recording]);

  useEffect(() => {
    if (audio) submitBtn.current?.focus();
  }, [audio]);

  useEffect(() => {
    if (phase === "interview" && !recording && !audio && !loading) {
      startBtn.current?.focus({ preventScroll: true });
    }
  }, [phase, currentIndex, recording, audio, loading]);

  useEffect(() => {
    const h = resultHeading.current;
    if (phase !== "result" || !interviewResult || !h) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    h.focus({ preventScroll: true });
  }, [phase, interviewResult]);

  useEffect(() => {
    if (!recording && !loading) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recording, loading]);

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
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

  function replaceAudio(next) {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = next?.url ?? null;
    setAudio(next);
  }

  function saveHistory(list) {
    setHistory(list);
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(list));
  }

  function performSignOut() {
    cleanupMedia();
    abort.current?.abort();
    [ACCESS_KEY, INTERVIEW_HISTORY_KEY, PENDING_INTERVIEW_KEY, "answer-scorer-history", "answer-scorer-goal"].forEach(
      (k) => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      },
    );
    setDialog(null);
    router.replace("/auth");
  }

  async function restartSameTopic() {
    const targetTopic = interviewResult?.goal || topic;
    if (!targetTopic) return;
    setRestarting(true);
    setRestartError("");
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: targetTopic }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace(`/auth?next=${encodeURIComponent(`/interview?topic=${encodeURIComponent(targetTopic)}`)}`);
        return;
      }
      if (!res.ok || !data?.questions?.length) {
        throw new Error(data?.error ?? "Couldn’t start a new interview right now. Please try again.");
      }
      setTopic(targetTopic);
      setQuestions(data.questions.slice(0, 5));
      setCurrentIndex(0);
      setAnswers([]);
      replaceAudio(null);
      setElapsed(0);
      setQuiet(false);
      setInterviewResult(null);
      setPhase("interview");
      setStatus(`Interview started. Question 1 of ${Math.min(5, data.questions.length)}.`);
      if (idParam) {
        sessionStorage.setItem(
          PENDING_INTERVIEW_KEY,
          JSON.stringify({ topic: targetTopic, questions: data.questions.slice(0, 5) }),
        );
        router.replace(`/interview?topic=${encodeURIComponent(targetTopic)}`);
      }
    } catch (e) {
      setRestartError(e.message);
    } finally {
      setRestarting(false);
    }
  }

  async function startRecording() {
    setError("");
    replaceAudio(null);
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
        replaceAudio({ ...wav, url: URL.createObjectURL(wav.blob) });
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
      if (s >= MAX_SECONDS) stopRecording();
    }, 200);
  }

  function stopRecording() {
    clearInterval(tick.current);
    if (media.current && media.current.state !== "inactive") media.current.stop();
    setRecording(false);
    setQuiet(false);
  }

  async function finalizeInterview(completedAnswers) {
    const totalScore = completedAnswers.reduce((sum, item) => sum + (item.skipped ? 0 : Number(item.score || 0)), 0);
    const totalCount = completedAnswers.length;
    const answeredCount = completedAnswers.filter((item) => !item.skipped).length;
    const averageScore = totalCount ? roundOneDecimal(totalScore / totalCount) : 0;

    let debrief = { summary: "", strengths: [], focusAreas: [] };
    if (answeredCount > 0) {
      setLoading(true);
      setLoadingText("Preparing your overall interview result…");
      setStatus("Preparing your overall interview result…");
      abort.current = new AbortController();
      try {
        const res = await fetch("/api/interview-summary", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...accessHeader() },
          body: JSON.stringify({ goal: topic, answers: completedAnswers }),
          signal: abort.current.signal,
        });
        const data = await res.json().catch(() => null);
        if (data?.needsCode) {
          router.replace(`/auth?next=${encodeURIComponent(authRedirectTarget)}`);
          return;
        }
        if (res.ok && data?.summary) {
          debrief = {
            summary: data.summary,
            strengths: data.strengths ?? [],
            focusAreas: data.focusAreas ?? [],
          };
        }
      } catch {
        // Fallback smoothly: per-question scores and feedback are still shown.
      } finally {
        setLoading(false);
        setLoadingText("");
      }
    }

    const record = {
      id: Date.now(),
      goal: topic,
      averageScore,
      totalScore: roundOneDecimal(totalScore),
      maxScore: totalCount * 10,
      answeredCount,
      totalCount,
      summary: debrief.summary,
      strengths: debrief.strengths,
      focusAreas: debrief.focusAreas,
      answers: completedAnswers,
    };

    setInterviewResult(record);
    setOpenItems({ 0: true });
    setPhase("result");
    saveHistory([record, ...history].slice(0, INTERVIEW_HISTORY_LIMIT));
    setStatus(`Interview complete. Overall score: ${averageScore} out of 10.`);
  }

  async function submitAnswer() {
    if (!audio) return;
    const q = questions[currentIndex];
    const isLast = currentIndex === questions.length - 1;

    setLoading(true);
    setLoadingText(
      isLast
        ? `Scoring final answer (${currentIndex + 1} of ${questions.length})…`
        : `Saving answer ${currentIndex + 1} of ${questions.length}…`,
    );
    setError("");
    setStatus(`Submitting answer ${currentIndex + 1} of ${questions.length}…`);
    abort.current = new AbortController();

    try {
      const form = new FormData();
      form.append("question", q);
      form.append("goal", topic);
      form.append("audio", audio.blob, "answer.wav");
      const res = await fetch("/api/score", {
        method: "POST",
        body: form,
        headers: accessHeader(),
        signal: abort.current.signal,
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace(`/auth?next=${encodeURIComponent(authRedirectTarget)}`);
        return;
      }
      if (!res.ok || !data) {
        throw new Error(
          data?.error ?? "Something went wrong while scoring. Your recording is kept, so submit it again.",
        );
      }

      const nextAnswers = [...answers, { question: q, skipped: false, ...data }];
      setAnswers(nextAnswers);
      replaceAudio(null);
      setElapsed(0);

      if (isLast) {
        setLoading(false);
        await finalizeInterview(nextAnswers);
      } else {
        const nextIdx = currentIndex + 1;
        setCurrentIndex(nextIdx);
        setLoading(false);
        setLoadingText("");
        setStatus(`Answer saved. Moving to question ${nextIdx + 1} of ${questions.length}.`);
      }
    } catch (e) {
      setLoading(false);
      setLoadingText("");
      if (e.name === "AbortError") {
        setStatus("Submission cancelled. Your recording is kept.");
      } else {
        setError(e.message);
        setStatus("");
      }
    }
  }

  async function skipQuestion() {
    if (recording || loading) return;
    const q = questions[currentIndex];
    const isLast = currentIndex === questions.length - 1;
    const nextAnswers = [...answers, { question: q, skipped: true, score: 0 }];
    setAnswers(nextAnswers);
    replaceAudio(null);
    setElapsed(0);
    setError("");

    if (isLast) {
      await finalizeInterview(nextAnswers);
    } else {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStatus(`Question skipped. Moving to question ${nextIdx + 1} of ${questions.length}.`);
    }
  }

  function endInterview() {
    if (answers.length > 0 || recording || audio) {
      setDialog("end-interview");
      return;
    }
    performEndInterview();
  }

  function performEndInterview() {
    cleanupMedia();
    abort.current?.abort();
    setRecording(false);
    setLoading(false);
    setLoadingText("");
    replaceAudio(null);
    setElapsed(0);
    setQuiet(false);
    setError("");
    setDialog(null);
    router.push("/topic");
  }

  function toggleItem(index) {
    setOpenItems((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  const allOpen =
    !!interviewResult?.answers?.length && interviewResult.answers.every((_, idx) => !!openItems[idx]);

  function toggleAllItems() {
    if (!interviewResult?.answers?.length) return;
    const nextState = !allOpen;
    const mapped = {};
    interviewResult.answers.forEach((_, idx) => {
      mapped[idx] = nextState;
    });
    setOpenItems(mapped);
  }

  const remaining = MAX_SECONDS - elapsed;
  const currentQuestion = questions[currentIndex] ?? "";
  const isLastQuestion = currentIndex === questions.length - 1;

  if (access !== "open") {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <TopBar mode="interview" />
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Checking access…</p>
        </section>
      </main>
    );
  }

  const [overallTone, overallLabel] = interviewResult ? interviewGrade(interviewResult.averageScore) : [];
  const scoreDecimals =
    interviewResult && !Number.isInteger(interviewResult.averageScore) ? 1 : 0;

  return (
    <main id="main-content" tabIndex={-1} className="page">
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      <TopBar
        mode="interview"
        codeRequired={codeRequired}
        onSignOut={() => setDialog("sign-out")}
        signOutDisabled={recording || loading || restarting}
      />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />5 questions</span>
          <span className="benefit-item"><span className="benefit-dot" />Spoken answers</span>
          <span className="benefit-item"><span className="benefit-dot" />End result</span>
        </div>
        <h1 translate="no">Mock <span>Interview.</span></h1>
        <p>Answer all 5 questions out loud on your chosen topic and review your full score and feedback at the end.</p>
      </header>

      {phase === "preparing" && (
        <>
          {prepareError ? (
            <section className="card" aria-labelledby="prep-err">
              <h2 id="prep-err">Couldn’t prepare questions</h2>
              <p className="alert" role="alert">
                {prepareError}
              </p>
              <div className="row">
                <button type="button" className="btn primary" onClick={() => loadQuestionsForTopic(topic)}>
                  Try again
                </button>
                <Link href="/topic" className="btn">
                  Change topic
                </Link>
              </div>
            </section>
          ) : (
            <section className="card loading" aria-busy="true">
              <div className="spinner" aria-hidden="true" />
              <p>Preparing 5 interview questions for “{topic}”…</p>
            </section>
          )}
        </>
      )}

      {phase === "interview" && (
        <>
          <section className="card" aria-labelledby="iq-title">
            <div className="interview-top">
              <div>
                <p className="interview-progress">
                  Question {currentIndex + 1} of {questions.length}
                </p>
                <p className="meta">{topic}</p>
              </div>
              <button type="button" className="btn small" onClick={endInterview} disabled={loading}>
                End interview
              </button>
            </div>

            <div className="step-bars" aria-hidden="true">
              {questions.map((_, idx) => (
                <span
                  key={idx}
                  className={
                    idx < currentIndex ? "step-bar done" : idx === currentIndex ? "step-bar active" : "step-bar"
                  }
                />
              ))}
            </div>

            <h2 id="iq-title" className="interview-question">
              {currentQuestion}
            </h2>
            <p className="hint tight">
              Answer out loud as you would in a real interview. Your score and feedback appear once all {questions.length}{" "}
              questions are finished.
            </p>
          </section>

          <section className="card" aria-labelledby="ia-title">
            <h2 id="ia-title">Your answer</h2>

            {recording || audio ? (
              <div className="recorder">
                <div
                  className="timer"
                  role="timer"
                  aria-label={recording ? `${fmt(Math.ceil(remaining))} left` : `${fmt(audio.seconds)} recorded`}
                >
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle className="track" cx="60" cy="60" r={RADIUS} />
                    <circle
                      className="progress"
                      cx="60"
                      cy="60"
                      r={RADIUS}
                      strokeDasharray={CIRCUMFERENCE}
                      strokeDashoffset={
                        CIRCUMFERENCE * (1 - (recording ? elapsed : audio.seconds) / MAX_SECONDS)
                      }
                    />
                  </svg>
                  <div className="time" aria-hidden="true">
                    <strong>{recording ? fmt(Math.ceil(remaining)) : fmt(audio.seconds)}</strong>
                    <span>{recording ? (remaining <= 15 ? "time to wrap up" : "left") : "recorded"}</span>
                  </div>
                </div>

                <div className="recorder-side">
                  {recording ? (
                    <>
                      <p className="status live">
                        <span className="dot" />
                        Recording
                      </p>
                      <div className="meter" aria-hidden="true">
                        <div ref={meter} />
                      </div>
                      {quiet && (
                        <p className="status warn">
                          We can’t hear anything. Check that the right microphone is selected and not muted.
                        </p>
                      )}
                      <div className="row">
                        <button type="button" ref={stopBtn} className="btn primary" onClick={stopRecording}>
                          {Icon.stop}Stop recording
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <audio controls src={audio.url} aria-label="Play back your answer" />
                      <div className="row">
                        <button type="button" ref={submitBtn} className="btn primary" onClick={submitAnswer} disabled={loading}>
                          {Icon.send}
                          {isLastQuestion ? "Submit & View results" : "Submit & Next question"}
                        </button>
                        <button type="button" className="btn" onClick={startRecording} disabled={loading}>
                          {Icon.redo}Record again
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="row">
                <button type="button" ref={startBtn} className="btn primary" onClick={startRecording} disabled={loading}>
                  {Icon.mic}Start recording
                </button>
                <button type="button" className="btn" onClick={skipQuestion} disabled={loading}>
                  {isLastQuestion ? "Skip & View results" : "Skip question"}
                </button>
                <p className="meta">Up to 2 minutes per answer.</p>
              </div>
            )}
          </section>

          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          {loading && (
            <section className="card loading" aria-busy="true">
              <div className="spinner" aria-hidden="true" />
              <p>{loadingText || "Processing your answer…"}</p>
              <button type="button" className="btn small" onClick={() => abort.current?.abort()}>
                Cancel
              </button>
            </section>
          )}
        </>
      )}

      {phase === "result" && interviewResult && (
        <>
          <section className={`card ${overallTone}`} aria-labelledby="ir-title">
            <div className="result-head">
              <h2 id="ir-title" ref={resultHeading} tabIndex={-1}>
                {interviewResult.past ? `Interview from ${shortDate(interviewResult.id)}` : "Interview result"}
              </h2>
              <p className="meta">{interviewResult.goal}</p>
            </div>

            <div className="score">
              <span className="score-num">
                <CountUp
                  key={interviewResult.id}
                  to={interviewResult.averageScore}
                  decimals={scoreDecimals}
                  duration={0.7}
                  easing="expo"
                  trigger="load"
                />
                <small> / 10</small>
              </span>
              <span className="verdict">{overallLabel}</span>
            </div>
            <p className="meta">
              Total {interviewResult.totalScore} / {interviewResult.maxScore} across {interviewResult.totalCount}{" "}
              questions · {interviewResult.answeredCount} answered
              {interviewResult.totalCount - interviewResult.answeredCount > 0
                ? ` · ${interviewResult.totalCount - interviewResult.answeredCount} skipped`
                : ""}
              .
            </p>

            {interviewResult.summary && (
              <div className="section">
                <h3>Overall feedback</h3>
                <p>{interviewResult.summary}</p>
              </div>
            )}

            {interviewResult.strengths?.length > 0 && (
              <div className="section">
                <h3>What went well</h3>
                <ul>
                  {interviewResult.strengths.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {interviewResult.focusAreas?.length > 0 && (
              <div className="section">
                <h3>Focus next</h3>
                <ul>
                  {interviewResult.focusAreas.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="section row">
              <Link href="/topic" className="btn primary">
                New topic
              </Link>
              <button type="button" className="btn" onClick={restartSameTopic} disabled={restarting}>
                {Icon.redo}
                {restarting ? "Starting…" : "Interview again"}
              </button>
            </div>
          </section>

          {restarting && (
            <section className="card loading" aria-busy="true">
              <div className="spinner" aria-hidden="true" />
              <p>Preparing 5 fresh questions for “{interviewResult.goal}”…</p>
            </section>
          )}

          {restartError && (
            <p className="alert" role="alert">
              {restartError}
            </p>
          )}

          <section className="card" aria-labelledby="ib-title">
            <div className="history-head">
              <h2 id="ib-title">Question breakdown</h2>
              <button type="button" className="btn small" onClick={toggleAllItems}>
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            </div>

            <div className="breakdown">
              {interviewResult.answers.map((item, idx) => {
                const isOpen = !!openItems[idx];
                const [itemTone] = item.skipped ? ["muted"] : grade(item.score);
                return (
                  <div key={idx} className="breakdown-item">
                    <button
                      type="button"
                      className="breakdown-toggle"
                      aria-expanded={isOpen}
                      onClick={() => toggleItem(idx)}
                    >
                      <span
                        className={item.skipped ? "badge skipped" : `badge ${itemTone}`}
                        aria-label={item.skipped ? "Skipped" : `Score ${item.score} out of 10`}
                      >
                        {item.skipped ? "—" : item.score}
                      </span>
                      <span className="breakdown-q">
                        <strong>Q{idx + 1}.</strong> {item.question}
                      </span>
                      <span className="breakdown-chevron" aria-hidden="true">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="breakdown-body">
                        {item.skipped ? (
                          <p className="meta">This question was skipped.</p>
                        ) : (
                          <>
                            <div className="breakdown-block">
                              <h3>Feedback</h3>
                              <p>{item.feedback}</p>
                            </div>

                            {item.improvements?.length > 0 && (
                              <div className="breakdown-block">
                                <h3>How to improve</h3>
                                <ul>
                                  {item.improvements.map((tip, tipIdx) => (
                                    <li key={tipIdx}>{tip}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="breakdown-block">
                              <h3>What you said</h3>
                              <p className="transcript">{item.transcript}</p>
                            </div>

                            {item.modelAnswer && (
                              <div className="breakdown-block">
                                <details>
                                  <summary>Show model answer</summary>
                                  <p>{item.modelAnswer}</p>
                                </details>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={dialog === "sign-out"}
        title="Sign out on this browser?"
        message="This forgets your saved access code and clears your interview history here so the next person starts fresh."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onConfirm={performSignOut}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog === "end-interview"}
        title="End this interview?"
        message="Your current answers and recording in this session will be discarded."
        confirmLabel="End interview"
        cancelLabel="Keep practising"
        onConfirm={performEndInterview}
        onCancel={() => setDialog(null)}
      />
    </main>
  );
}

export default function InterviewPage() {
  return (
    <Suspense
      fallback={
        <main id="main-content" tabIndex={-1} className="page">
          <TopBar mode="interview" />
          <section className="card loading" aria-busy="true">
            <div className="spinner" aria-hidden="true" />
            <p>Loading interview…</p>
          </section>
        </main>
      }
    >
      <InterviewContent />
    </Suspense>
  );
}
