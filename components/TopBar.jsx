import Link from "next/link";

export default function TopBar({ mode, codeRequired, onSignOut, signOutDisabled }) {
  return (
    <nav className="topbar" aria-label="Primary">
      <Link href="/" className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </span>
        <span className="brand-wordmark" translate="no">
          Practice<span>Room</span>
        </span>
      </Link>

      {mode !== "auth" && (
        <div className="row">
          {mode === "interview" || mode === "topic" ? (
            <Link href="/" className="btn small">
              Single question
            </Link>
          ) : (
            <Link href="/topic" className="btn small">
              Mock interview
            </Link>
          )}
          {codeRequired && onSignOut && (
            <button type="button" className="btn small" onClick={onSignOut} disabled={signOutDisabled}>
              Sign out
            </button>
          )}
        </div>
      )}
    </nav>
  );
}
