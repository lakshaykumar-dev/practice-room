# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People improving how they communicate out loud: mostly job candidates (developers, managers, product people) rehearsing interview answers, and anyone practising for meetings or presentations. They practise on their own, at a desk with a laptop microphone. They say what they are preparing for, pick one of five suggested questions or type their own, answer it out loud, and want an honest read on how good the answer was.

## Product Purpose

Practice Room turns solo interview practice into a feedback loop: question, spoken answer, score with specific feedback, a model answer to compare against, and a history of attempts to see improvement. Success is a candidate who retries a question and scores higher.

## Positioning

The answer is spoken, not typed, so it practises the real interview skill. The audio is transcribed with the question as context (so technical terms are heard correctly) and graded by a separate, larger model.

## Operating Context

Single page, used in short repeated sessions. Chrome or Edge on desktop; needs microphone permission. Each attempt calls two NVIDIA NIM models (transcription: nemotron-3-nano-omni; scoring: nemotron-3-ultra), so scoring takes several seconds.

## Capabilities and Constraints

- First step: the user states a goal (e.g. “a .NET developer interview”); the AI suggests the 5 most likely questions. The goal is sent with every attempt so transcription and scoring use that context. Goal and suggestions persist in localStorage.
- Recording is capped at 2 minutes and stops automatically.
- Audio is converted to 16 kHz mono WAV in the browser and is not stored.
- Results: score out of 10, feedback, improvement tips, transcript ("What you said"), model answer.
- History of the latest 50 attempts is kept in localStorage, in that browser only.
- Next.js (App Router, JavaScript, plain CSS); no auth, no database.

## Brand Commitments

Name: Practice Room. Voice: a calm, focused coach. Quiet and low-pressure, honest feedback; a practice room, not an exam. No logo or other brand assets yet.

## Evidence on Hand

None. No testimonials, usage data or sample questions; do not invent any.

## Product Principles

1. The answer is the work: the question, the recording and the feedback lead; chrome recedes.
2. Honest over flattering: scores and feedback are stated plainly.
3. Low pressure: nothing about the UI should feel like a timed exam beyond the real 2-minute limit.
4. Every state is clear: the user always knows whether it is ready, recording, working, done or failed.

## Accessibility & Inclusion

WCAG 2.1 AA contrast; fully keyboard operable; respects reduced motion.
