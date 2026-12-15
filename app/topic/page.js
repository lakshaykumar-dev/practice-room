"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  ACCESS_KEY,
  EXAMPLE_GOALS,
  INTERVIEW_HISTORY_KEY,
  PENDING_INTERVIEW_KEY,
  accessHeader,
  interviewGrade,
  shortDate,
} from "@/lib/practice";

export default function TopicPage() {
  const router = useRouter();
  const [access, setAccess] = useState("checking"); // checking | open
  const [codeRequired, setCodeRequired] = useState(false);

  const [topic, setTopic] = useState("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState([]);
  const [dialog, setDialog] = useState(null); // clear-history | sign-out | null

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
          router.replace("/auth?next=/topic");
          return;
        }
        setCodeRequired(!!(await r.json().catch(() => null))?.required);
        setAccess("open");
      })
      .catch(() => setAccess("open"));
  }, [router]);

  useEffect(() => {
    if (access !== "open" || !matchMedia("(pointer: fine)").matches) return;
    document.getElementById("topic")?.focus({ preventScroll: true });
  }, [access]);

  function performClearHistory() {
    setHistory([]);
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify([]));
    setDialog(null);
  }

  function performSignOut() {
    [ACCESS_KEY, INTERVIEW_HISTORY_KEY, PENDING_INTERVIEW_KEY, "answer-scorer-history", "answer-scorer-goal"].forEach(
      (k) => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      },
    );
    setDialog(null);
    router.replace("/auth");
  }

  async function startInterview(customTopic = topic) {
    const clean = customTopic.trim();
    if (!clean) return;
    setTopic(clean);
    setStarting(true);
    setStartError("");
    setStatus("Refining topic and preparing 5 interview questions…");
    try {
      const ctxRes = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: clean }),
      });
      const ctxData = await ctxRes.json().catch(() => null);
      if (ctxData?.needsCode) {
        router.replace("/auth?next=/topic");
        return;
      }
      const refinedTopic = ctxRes.ok && ctxData?.context ? ctxData.context : clean;

      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: refinedTopic }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/topic");
        return;
      }
      if (!res.ok || !data?.questions?.length) {
        throw new Error(data?.error ?? "Couldn’t start the interview right now. Please try again.");
      }
      sessionStorage.setItem(
        PENDING_INTERVIEW_KEY,
        JSON.stringify({ topic: refinedTopic, questions: data.questions.slice(0, 5) }),
      );
      router.push(`/interview?topic=${encodeURIComponent(refinedTopic)}`);
    } catch (e) {
      setStartError(e.message);
      setStatus("");
      setStarting(false);
    }
  }

  if (access !== "open") {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <TopBar mode="topic" />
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

      <TopBar
        mode="topic"
        codeRequired={codeRequired}
        onSignOut={() => setDialog("sign-out")}
        signOutDisabled={starting}
      />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />5 questions</span>
          <span className="benefit-item"><span className="benefit-dot" />Spoken answers</span>
          <span className="benefit-item"><span className="benefit-dot" />End result</span>
        </div>
        <h1 translate="no">
          Pick a <span>Topic.</span>
        </h1>
        <p>Tell us what you’re preparing for. Next, we’ll walk you through 5 spoken questions and score the full interview.</p>
      </header>

      <section className="card" aria-labelledby="t-title">
        <h2 id="t-title">
          <label htmlFor="topic">Choose your interview topic</label>
        </h2>
        <p className="hint" id="t-hint">
          Once you start, you’ll move to the interview screen for 5 questions and get your full result at the end.
        </p>
        <form
          className="goal-row"
          onSubmit={(e) => {
            e.preventDefault();
            startInterview();
          }}
        >
          <input
            id="topic"
            name="topic"
            type="text"
            autoComplete="off"
            aria-describedby="t-hint"
            value={topic}
            disabled={starting}
            maxLength={300}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. A .NET developer interview…"
          />
          <button className="btn primary" type="submit" disabled={!topic.trim() || starting}>
            {starting ? "Starting…" : "Start interview"}
          </button>
        </form>
        {!topic.trim() && (
          <div className="row examples">
            <span className="meta">Try:</span>
            {EXAMPLE_GOALS.map((x) => (
              <button
                key={x}
                type="button"
                className="btn small"
                onClick={() => startInterview(x)}
                disabled={starting}
              >
                {x}
              </button>
            ))}
          </div>
        )}
        {startError && (
          <p className="status warn status-spaced" role="alert">
            {startError}
          </p>
        )}
      </section>

      {starting && (
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Preparing 5 interview questions for “{topic}”…</p>
        </section>
      )}

      {history.length > 0 && (
        <section className="card" aria-labelledby="ih-title">
          <div className="history-head">
            <h2 id="ih-title">Past interviews</h2>
            <button type="button" className="btn small" onClick={() => setDialog("clear-history")}>
              Clear history
            </button>
          </div>
          <ul className="history">
            {history.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/interview?id=${item.id}`)}
                  aria-label={`${item.goal}, scored ${item.averageScore} out of 10, ${shortDate(item.id)}`}
                >
                  <span className={`badge ${interviewGrade(item.averageScore)[0]}`} aria-hidden="true">
                    {item.averageScore}
                  </span>
                  <span className="history-q" aria-hidden="true">
                    {item.goal}
                  </span>
                  <span className="history-date" aria-hidden="true">
                    {shortDate(item.id)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={dialog === "clear-history"}
        title="Delete all past interviews?"
        message="This removes your saved mock interview history from this browser and can’t be undone."
        confirmLabel="Delete history"
        cancelLabel="Keep history"
        onConfirm={performClearHistory}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog === "sign-out"}
        title="Sign out on this browser?"
        message="This forgets your saved access code and clears your practice history here so the next person starts fresh."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onConfirm={performSignOut}
        onCancel={() => setDialog(null)}
      />
    </main>
  );
}
