# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People improving how they communicate out loud: mostly job candidates (developers, managers, product people) rehearsing interview answers, and anyone practising for meetings or presentations. They practise on their own, at a desk with a laptop microphone. In single-question mode they say what they are preparing for, pick one of five suggested questions or type their own, answer it out loud, and get an honest read on how good the answer was. In mock-interview mode they enter a topic, answer 5 spoken questions back to back, and receive an overall interview score and debrief at the end.

## Product Purpose

Practice Room turns solo interview practice into a feedback loop: question, spoken answer, score with specific feedback, a model answer to compare against, and a history of attempts (and completed mock interviews) to see improvement. Success is a candidate who retries a question or completes an interview and scores higher.

## Positioning

The answer is spoken, not typed, so it practises the real interview skill. The audio is transcribed with the question as context (so technical terms are heard correctly) and graded by a separate, larger model.

## Operating Context

Five focused routes (`/` to set what you are preparing for and let AI refine it into clean context, `/practice` to type or request suggested questions and record spoken answers, `/auth` for access-code unlock, `/topic` for choosing a mock-interview topic, and `/interview` for the 5-question spoken interview and final result), used in short repeated sessions. Chrome or Edge on desktop; needs microphone permission. Context refinement, question suggestions, and interview summaries call `nemotron-3-ultra`; each scored answer calls `nemotron-3-nano-omni` (transcription) and `nemotron-3-ultra` (scoring), so processing takes several seconds.

## Capabilities and Constraints

- **Auth page (`/auth`):** when `APP_ACCESS_CODE` is configured, locked pages redirect here for access-code entry; once verified, the user continues to `/` (or their requested page).
- **Goal & context preparation (`/` → `/api/context` → `/practice`):** on `/`, the user writes freely what they are preparing for (rough notes or imperfect grammar allowed). NVIDIA rewrites it into clear, well-worded context (`POST /api/context`) and opens `/practice`.
- **Question & answer practice (`/practice`):** displays the refined context, provides a question input, asks below the input whether the user wants suggested questions generated from their context (`POST /api/questions`), and runs fullscreen spoken recording (`> 5s` auto-submit) with scoring and attempt history.
- **Topic & mock-interview flow (`/topic` → `/interview`):** the user enters a topic on `/topic`, generates 5 questions, and transitions to `/interview?topic=…` for a sequential 5-question spoken interview (with skip support) that hides per-question scores until the end, finishing with an overall score, summary debrief, strengths, focus areas, and an expandable breakdown of all 5 questions.
- Recording opens a distraction-free full-screen focus mode showing only the active question (plus topic and question number in mock-interview mode), timer ring, live mic meter, and Stop button; capped at 2 minutes per answer and stops automatically.
- Recordings must be longer than 5 seconds (`> 5s`) to be sent for AI transcription and scoring; shorter recordings are rejected locally with a clear notice, and recordings longer than 5 seconds submit automatically on stop without extra playback/re-record steps.
- Audio is converted to 16 kHz mono WAV in the browser and is not stored.
- Results: score out of 10, feedback, improvement tips, transcript ("What you said"), model answer.
- History of up to 50 single-question attempts (`answer-scorer-history`) and 20 mock interviews (`practice-room-interviews`) is kept in `localStorage` in that browser only.
- Next.js (App Router, JavaScript, plain CSS); optional shared access code (`APP_ACCESS_CODE`), no accounts, no database.

## Brand Commitments

Name: Practice Room. Voice: a calm, focused coach. Direct, honest feedback without exam gimmicks; a focused studio rather than a noisy dashboard.

## Evidence on Hand

None. No testimonials, usage data or sample questions; do not invent any.

## Product Principles

1. The answer is the work: the question, the recording and the feedback lead; chrome recedes.
2. Honest over flattering: scores and feedback are stated plainly.
3. Low pressure: nothing about the UI should feel like a panic-inducing exam beyond the real 2-minute limit.
4. Every state is clear: the user always knows whether it is ready, recording, working, done or failed.

## Accessibility & Inclusion

WCAG 2.1 AA contrast; fully keyboard operable; respects reduced motion.
