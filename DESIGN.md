---
name: Practice Room
description: Practise interview answers out loud and get honest feedback.
colors:
  paper: "#f7f6f3"
  card: "#ffffff"
  ink: "#1c1b19"
  ink-soft: "#3a3834"
  graphite: "#5c5a55"
  rule: "#e3e1db"
  field-edge: "#8c8a83"
  linen: "#f1f0ec"
  disabled-bg: "#ecebe6"
  disabled-ink: "#6b6962"
  signal-red: "#b91c1c"
  ochre: "#b45309"
  pine: "#15803d"
typography:
  display:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  score:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "3.5rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "tnum"
  timer:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: "tnum"
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  xs: "3px"
  sm: "6px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink-soft}"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.linen}"
  button-disabled:
    backgroundColor: "{colors.disabled-bg}"
    textColor: "{colors.disabled-ink}"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "24px"
  textarea:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  score-badge:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.sm}"
    height: "28px"
    width: "40px"
---

# Design System: Practice Room

## Overview

**Creative North Star: "The Practice Room"**

A quiet room with a desk, a notebook and a coach who tells you the truth. Warm paper instead of screen grey, a reading serif for the moments that matter (the question, the score), and a plain, highly legible sans for everything you read while working. Nothing competes with the question you are answering or the feedback you get back.

Calm is a functional requirement, not a mood: the user is rehearsing under self-imposed pressure, so the interface never adds urgency. Red is reserved for one live signal (the recording dot) and real errors. Time pressure is stated in words ("time to wrap up"), never by turning the screen red. Rejected looks: dashboard chrome, gradients, glow, glass, emoji, exam-style red countdowns.

**Key Characteristics:**
- Warm neutral paper and ink, one restrained signal colour.
- Literata for the question, headings and the score; Atkinson Hyperlegible Next for reading.
- Flat cards on paper with 1px rules; no shadows.
- One focal motion: the score counting up when a result arrives.

## Colors

Warm ink on paper; colour appears only to grade a score or flag a live state.

### Primary
- **Ink** (#1c1b19): text, primary buttons, focus rings, the timer ring and the mic meter.
- **Ink Soft** (#3a3834): primary button hover.

### Neutral
- **Paper** (#f7f6f3): page background and browser theme colour.
- **Card** (#ffffff): card surfaces.
- **Graphite** (#5c5a55): secondary text, hints, meta lines (≥6:1 on paper and card).
- **Rule** (#e3e1db): card edges, section dividers, ring and meter tracks.
- **Field Edge** (#8c8a83): input and secondary-button borders (≥3:1, so controls are findable).
- **Linen** (#f1f0ec): hover fill and locked textarea.

### Tertiary (grading)
- **Pine** (#15803d): "Strong answer" (8–10).
- **Ochre** (#b45309): "Partly there" (5–7).
- **Signal Red** (#b91c1c): "Needs work" (0–4), the recording dot, errors.

### Named Rules
**The One Signal Rule.** While recording, red appears exactly once: the steady dot. Buttons, rings and captions stay ink.
**The Readable Grade Rule.** Grade colours are text colours at ≥4.5:1 on card; never lighten them for "softness".

## Typography

**Display Font:** Literata (Georgia fallback), a warm book serif that makes the question and score feel considered.
**Body Font:** Atkinson Hyperlegible Next (system-ui fallback), chosen for letterform clarity while reading feedback.

### Hierarchy
- **Display** (600, 2rem, 1.15, -0.01em): page title only.
- **Score** (600, 3.5rem, 1, tabular): the result number.
- **Timer** (600, 1.5rem, 1.2, tabular): the countdown digits inside the ring.
- **Title** (600, 1.25rem, 1.3): card headings.
- **Body** (400, 1rem, 1.55, max 68ch): feedback, tips, transcript; section headings use body size at 700.
- **Label** (400, 0.875rem): hints, meta lines, dates, status.

## Layout

Single column, max 720px, 20px side padding (16px card padding under 520px). Cards stack with 16px gaps; sections inside a card divide with a 1px rule and 18px spacing. The recorder is a row of timer ring + controls that wraps on narrow screens. History rows are a three-column grid (badge, question, date) that stacks the date under the question below 520px.

## Elevation & Depth

Flat. No shadows anywhere; depth comes from white cards on paper with a 1px Rule border.

## Shapes

Gently rounded: 12px cards, 3px meter bars, 8px buttons and inputs, 6px badges and history rows, full circles only for the timer ring and status dot.

## Components

**Buttons.** Quietly solid. 44px tall, 8px radius, 600 weight, 16px icons from one stroke family. Primary is ink on white text; secondary is card with a Field Edge border. Hover deepens (Ink Soft) or fills Linen; press scales to 0.97 over 160ms; disabled is a flat Disabled fill with readable text, never faded opacity. Small variant (36px) for secondary actions like Clear history and Cancel.

**Question field.** Textarea with a clickable label (the card heading), Field Edge border, ink focus ring. Locks (Linen fill) once a recording exists; "Change question" discards the recording.

**Recorder.** Hidden until recording. 112px ring counts down from 2:00 in ink; caption changes to "time to wrap up" in the last 15s. A steady red dot labels "Recording", an ink meter shows input level, and a red warning appears after 4s of silence.

**Result card.** Title ("Result", "Previous attempt" or "Attempt from …"), score number with grade verdict, criteria line and previous best for the same question, then Feedback, How to improve, What you said (italic graphite), and the model answer behind a disclosure.

**History.** Full-width row buttons with an outlined grade badge, the question and a short date; newest first, capped at 50.

## Do's and Don'ts

### Do:
- **Do** keep red to the recording dot, "Needs work" and errors.
- **Do** use Literata only for the title, card headings, the timer digits and the score.
- **Do** give every control a 44px target (36px for small secondary actions) and an ink focus ring.
- **Do** honour reduced motion: no press scale, no transitions on ring and meter, a gentle pulse instead of the spinner, the score shown without counting.

### Don't:
- **Don't** add shadows, gradients, glass or glow.
- **Don't** use opacity to show disabled states.
- **Don't** add step numbers, eyebrows or labels above headings.
- **Don't** show a raw model or HTTP error to the user; say what failed and what to do next.
