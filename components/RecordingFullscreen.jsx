"use client";
import { useEffect, useId } from "react";
import { CIRCUMFERENCE, Icon, MAX_SECONDS, MIN_SECONDS, RADIUS, fmt } from "@/lib/practice";

export default function RecordingFullscreen({
  open,
  topic,
  question,
  stepIndex,
  totalSteps,
  elapsed,
  quiet,
  meterRef,
  stopBtnRef,
  onStop,
  onFullscreenExit,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    stopBtnRef.current?.focus();

    let wasFullscreen = !!document.fullscreenElement;
    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreen = true;
      } else if (wasFullscreen) {
        wasFullscreen = false;
        onFullscreenExit?.();
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [open, stopBtnRef, onFullscreenExit]);

  if (!open) return null;

  const remaining = Math.max(0, MAX_SECONDS - elapsed);

  return (
    <div
      className="recording-fullscreen"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="recording-fullscreen-inner">
        <div className="card">
          {totalSteps > 0 && (
            <>
              <div className="interview-top">
                <div>
                  <p className="interview-progress">
                    Question {stepIndex + 1} of {totalSteps}
                  </p>
                  {topic && <p className="meta">{topic}</p>}
                </div>
              </div>
              <div className="step-bars" aria-hidden="true">
                {Array.from({ length: totalSteps }, (_, idx) => (
                  <span
                    key={idx}
                    className={
                      idx < stepIndex ? "step-bar done" : idx === stepIndex ? "step-bar active" : "step-bar"
                    }
                  />
                ))}
              </div>
            </>
          )}

          {!totalSteps && topic && <p className="interview-progress">{topic}</p>}

          <h2 id={titleId} className="interview-question">
            {question}
          </h2>
          <p className="hint tight">
            Speak your answer out loud (more than {MIN_SECONDS} seconds, up to 2 minutes). Exiting full screen stops
            recording with no answer saved.
          </p>
        </div>

        <div className="card">
          <div className="recorder">
            <div className="timer" role="timer" aria-label={`${fmt(Math.ceil(remaining))} left`}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="track" cx="60" cy="60" r={RADIUS} />
                <circle
                  className="progress"
                  cx="60"
                  cy="60"
                  r={RADIUS}
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={CIRCUMFERENCE * (1 - elapsed / MAX_SECONDS)}
                />
              </svg>
              <div className="time" aria-hidden="true">
                <strong>{fmt(Math.ceil(remaining))}</strong>
                <span>{remaining <= 15 ? "time to wrap up" : "left"}</span>
              </div>
            </div>

            <div className="recorder-side">
              <p className="status live">
                <span className="dot" />
                Recording
              </p>
              <div className="meter" aria-hidden="true">
                <div ref={meterRef} />
              </div>
              {quiet && (
                <p className="status warn">
                  We can’t hear anything. Check that the right microphone is selected and not muted.
                </p>
              )}
              <div className="row">
                <button type="button" ref={stopBtnRef} className="btn primary" onClick={onStop}>
                  {Icon.stop}Stop recording
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
