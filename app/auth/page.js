"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import TopBar from "@/components/TopBar";
import { ACCESS_KEY, accessHeader } from "@/lib/practice";

function safeDestination(raw) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/auth")) {
    return "/topic";
  }
  return raw;
}

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeDestination(searchParams.get("next"));

  const [checking, setChecking] = useState(true);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/access", { headers: accessHeader() })
      .then((r) => {
        if (r.status === 401) {
          setChecking(false);
          return;
        }
        router.replace(nextPath);
      })
      .catch(() => setChecking(false));
  }, [router, nextPath]);

  useEffect(() => {
    if (checking || !matchMedia("(pointer: fine)").matches) return;
    document.getElementById("code")?.focus({ preventScroll: true });
  }, [checking]);

  async function submitCode(e) {
    e.preventDefault();
    const code = codeInput.trim();
    if (!code) return;
    setSubmitting(true);
    setCodeError("");
    try {
      const res = await fetch("/api/access", { headers: { "x-access-code": code } });
      if (res.status === 401) {
        setCodeError("That code isn’t right. Check it and try again.");
        return;
      }
      if (!res.ok) throw new Error();
      localStorage.setItem(ACCESS_KEY, code);
      router.replace(nextPath);
    } catch {
      setCodeError("Couldn’t check the code. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="page">
      <TopBar mode="auth" />

      <header className="header">
        <div className="benefit-pill" aria-hidden="true">
          <span className="benefit-item"><span className="benefit-dot" />Private room</span>
          <span className="benefit-item"><span className="benefit-dot" />Saved in browser</span>
        </div>
        <h1 translate="no">
          Enter <span>Access Code.</span>
        </h1>
        <p>Enter the access code you were given to open Practice Room and choose your interview topic.</p>
      </header>

      {checking ? (
        <section className="card loading" aria-busy="true">
          <div className="spinner" aria-hidden="true" />
          <p>Checking access…</p>
        </section>
      ) : (
        <section className="card" aria-labelledby="c-title">
          <h2 id="c-title">
            <label htmlFor="code">Access code</label>
          </h2>
          <p className="hint" id="c-hint">
            Your code is stored in this browser so you only have to enter it once.
          </p>
          <form className="goal-row" onSubmit={submitCode}>
            <input
              id="code"
              name="access-code"
              type="password"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={codeError ? "c-error" : "c-hint"}
              aria-invalid={!!codeError}
              value={codeInput}
              disabled={submitting}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter access code…"
            />
            <button className="btn primary" type="submit" disabled={!codeInput.trim() || submitting}>
              {submitting ? "Checking…" : "Unlock room"}
            </button>
          </form>
          {codeError && (
            <p className="status warn status-spaced" id="c-error" role="alert">
              {codeError}
            </p>
          )}
        </section>
      )}
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <main id="main-content" tabIndex={-1} className="page">
          <TopBar mode="auth" />
          <section className="card loading" aria-busy="true">
            <div className="spinner" aria-hidden="true" />
            <p>Checking access…</p>
          </section>
        </main>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
