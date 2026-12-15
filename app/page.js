"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TopBar from "@/components/TopBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  ACCESS_KEY,
  EXAMPLE_GOALS,
  GOAL_KEY,
  HISTORY_KEY,
  accessHeader,
} from "@/lib/practice";

export default function Home() {
  const router = useRouter();
  const [access, setAccess] = useState("checking"); // checking | open
  const [codeRequired, setCodeRequired] = useState(false);

  const [goal, setGoal] = useState("");
  const [savedContext, setSavedContext] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null); // sign-out | null

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GOAL_KEY));
      if (saved) {
        setGoal(saved.rawGoal ?? saved.context ?? saved.goal ?? "");
        setSavedContext((saved.context ?? saved.goal ?? "").trim());
      }
    } catch {
      localStorage.removeItem(GOAL_KEY);
    }
  }, []);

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
    document.getElementById("goal")?.focus({ preventScroll: true });
  }, [access]);

  useEffect(() => {
    if (!preparing) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [preparing]);

  function performSignOut() {
    [ACCESS_KEY, HISTORY_KEY, GOAL_KEY].forEach((k) => localStorage.removeItem(k));
    setDialog(null);
    router.replace("/auth");
  }

  async function prepareContext(customGoal = goal) {
    const raw = customGoal.trim();
    if (!raw) return;
    setGoal(raw);
    setPreparing(true);
    setError("");
    setStatus("Refining your preparation context…");

    try {
      const res = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...accessHeader() },
        body: JSON.stringify({ goal: raw }),
      });
      const data = await res.json().catch(() => null);
      if (data?.needsCode) {
        router.replace("/auth?next=/");
        return;
      }
      if (!res.ok || !data?.context) {
        throw new Error(data?.error ?? "Couldn’t prepare your context right now. Please try again.");
      }

      localStorage.setItem(
        GOAL_KEY,
        JSON.stringify({
          rawGoal: raw,
          context: data.context,
          goal: data.context,
          suggestions: [],
        }),
      );
      setStatus("Context ready. Opening practice page…");
      router.push("/practice");
    } catch (e) {
      setError(e.message);
      setStatus("");
      setPreparing(false);
    }
  }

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

      <TopBar
        mode="single"
        codeRequired={codeRequired}
        onSignOut={() => setDialog("sign-out")}
        signOutDisabled={preparing}
      />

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
          Tell us what you’re preparing for in your own words. We’ll turn it into clear context, then move you to the
          practice room to answer questions out loud.
        </p>
      </header>

      <section className="card" aria-labelledby="g-title">
        <h2 id="g-title">
          <label htmlFor="goal">What are you preparing for?</label>
        </h2>
        <p className="hint" id="g-hint">
          Write freely—short notes or rough grammar are fine. AI will shape this into clear context for your questions
          and scoring.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            prepareContext();
          }}
        >
          <textarea
            id="goal"
            name="goal"
            autoComplete="off"
            rows={3}
            aria-describedby="g-hint"
            value={goal}
            disabled={preparing}
            maxLength={600}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. .NET developer interview, 3 years experience with APIs and SQL Server…"
          />
          <div className="row status-spaced">
            <button className="btn primary" type="submit" disabled={!goal.trim() || preparing}>
              {preparing ? "Preparing context…" : "Continue to practice"}
            </button>
            {savedContext && !preparing && (
              <Link href="/practice" className="btn">
                Use saved context
              </Link>
            )}
          </div>
        </form>

        {!goal.trim() && (
          <div className="row examples">
            <span className="meta">Try:</span>
            {EXAMPLE_GOALS.map((x) => (
              <button
                key={x}
                type="button"
                className="btn small"
                onClick={() => prepareContext(x)}
                disabled={preparing}
              >
                {x}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="status warn status-spaced" role="alert">
            {error}
          </p>
        )}
      </section>

      {preparing && (
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Refining your preparation context with AI…</p>
        </section>
      )}

      {savedContext && !preparing && (
        <section className="card" aria-labelledby="saved-ctx-title">
          <h2 id="saved-ctx-title">Saved context</h2>
          <p className="context-copy">{savedContext}</p>
        </section>
      )}

      <ConfirmDialog
        open={dialog === "sign-out"}
        title="Sign out on this browser?"
        message="This forgets your access code and clears your saved context and practice history here so the next person starts fresh."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onConfirm={performSignOut}
        onCancel={() => setDialog(null)}
      />
    </main>
  );
}
