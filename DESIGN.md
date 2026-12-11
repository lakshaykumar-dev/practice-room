---
name: Practice Room
description: Practise interview answers out loud and get honest feedback.
colors:
  obsidian: "#0a0a0b"
  surface: "#151515"
  surface-elevated: "#1c1c1f"
  input-bg: "#0f0f11"
  ink-white: "#ffffff"
  muted-ash: "#9a9a9f"
  body-light: "#e2e2e6"
  crimson: "#e11d27"
  coral: "#ff3b4e"
  maroon: "#2a0b10"
  scrollbar-thumb: "#3a1820"
  alert-text: "#ffd5d8"
  disabled-bg: "#222226"
  disabled-ink: "#9a9a9f"
  pine: "#4ade80"
  ochre: "#fbbf24"
  hairline: "rgba(255, 255, 255, 0.08)"
  field-edge: "rgba(255, 255, 255, 0.14)"
  hover-fill: "rgba(255, 255, 255, 0.06)"
  pill-fill: "rgba(255, 255, 255, 0.03)"
  track: "rgba(255, 255, 255, 0.1)"
  focus-edge: "rgba(255, 59, 78, 0.65)"
  hover-edge: "rgba(255, 59, 78, 0.55)"
  alert-edge: "rgba(255, 59, 78, 0.45)"
  alert-bg: "rgba(42, 11, 16, 0.5)"
  maroon-tint: "rgba(42, 11, 16, 0.65)"
  avatar-edge: "rgba(255, 59, 78, 0.35)"
  chevron-edge: "rgba(255, 59, 78, 0.28)"
  surface-tint: "rgba(255, 255, 255, 0.02)"
  backdrop: "rgba(10, 10, 11, 0.78)"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 6vw, 3.75rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  wordmark:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  wordmark-sm:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  interview-question:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.45rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  score:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  timer:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.2
    fontFeature: "tnum"
  lead:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.55
  credit:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  xs: "3px"
  sm: "8px"
  md: "10px"
  chip: "12px"
  control: "14px"
  field: "16px"
  box: "18px"
  card: "22px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.crimson}"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.obsidian}"
  button-secondary:
    backgroundColor: "{colors.pill-fill}"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.hover-fill}"
  button-disabled:
    backgroundColor: "{colors.disabled-bg}"
    textColor: "{colors.disabled-ink}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "28px"
  textarea:
    backgroundColor: "{colors.input-bg}"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.field}"
    padding: "12px 14px"
  score-badge:
    backgroundColor: "{colors.surface-tint}"
    rounded: "{rounded.sm}"
    height: "28px"
    width: "42px"
---

# Design System: Practice Room

## Overview

**Creative North Star: "The Studio Booth"**

A dark, high-contrast recording booth inspired by PurePin's crisp obsidian-and-crimson aesthetic. An obsidian canvas (`#0a0a0b`) warmed only by a subtle top-right maroon radial wash (`#2a0b10`), crisp `#151515` flat cards separated by hairline `1px` rules (`rgba(255, 255, 255, 0.08)`), bold Bricolage Grotesque headings with a coral accent word, and DM Sans for scannable body copy and feedback.

**Key Characteristics:**
- Dark obsidian ground (`#0a0a0b`) with `#151515` flat cards and subtle hairline borders; no box-shadows.
- Bricolage Grotesque for display titles, card headings, timer digits, and scores; DM Sans for UI copy and feedback.
- Crimson (`#e11d27`) and coral (`#ff3b4e`) reserved for primary actions, brand accents, active states, and live recording signals.
- One focal motion: `CountUp` revealing the score when a result arrives.

## Colors

### Primary
- **Crimson** (#e11d27): primary action buttons and the header brand mark.
- **Coral** (#ff3b4e): hover fills for primary actions, brand wordmark accent, active recording dot, progress ring, focus rings, and "Needs work" grades.

### Neutral
- **Obsidian** (#0a0a0b): page background and browser theme colour.
- **Surface** (#151515): card surfaces.
- **Input Background** (#0f0f11): recessed inputs, textareas, and selectable question rows.
- **Ink White** (#ffffff): primary text and headings.
- **Muted Ash** (#9a9a9f): secondary text, hints, placeholders, dates, and disabled labels (≥4.5:1 on surfaces).
- **Hairline** (rgba(255, 255, 255, 0.08)): card borders and section dividers.
- **Field Edge** (rgba(255, 255, 255, 0.14)): input and secondary-button borders.
- **Maroon** (#2a0b10): top-right atmospheric page wash, text selection, avatar tint, and accordion toggle fill.

### Tertiary (grading)
- **Pine** (#4ade80): "Strong answer" / "Strong interview" (8–10).
- **Ochre** (#fbbf24): "Partly there" (5–7.9).
- **Coral** (#ff3b4e): "Needs work" (0–4.9), recording dot, and errors.

## Typography

**Display Font:** Bricolage Grotesque (system-ui fallback), 700–800 weight with tight tracking (`-0.02em` to `-0.04em`).
**Body Font:** DM Sans (system-ui fallback), 400–700 weight for clear reading across feedback, transcripts, and controls.

### Hierarchy
- **Display** (800, clamp(2.5rem, 6vw, 3.75rem), 1, -0.04em): page hero `<h1>`.
- **Score** (800, 3.5rem, 1, tabular): result score reveal.
- **Timer** (800, 1.5rem, 1.2, tabular): countdown digits inside the ring.
- **Title** (700, 1.25rem, 1.3): card headings (`1.45rem` for active mock-interview questions).
- **Body** (400, 1rem, 1.55, max 68ch): feedback, tips, transcript, and author note (`max 66ch`).
- **Label** (500, 0.875rem): hints, meta lines, dates, and pill controls.

## Layout

Single column, max `860px` (`24px` side padding; `16px` on `<= 640px`). Top navigation bar (`topbar`) separates brand mark and mode links (`Single question` / `Mock interview`). Cards stack with `18px` gaps; sections inside a card divide with `1px` hairlines and `18px` spacing.

## Elevation & Depth

Flat. No box-shadows anywhere; depth comes from `#151515` cards on `#0a0a0b` canvas with `1px` hairline borders and `#0f0f11` recessed inputs.

## Shapes

Consistent corner hierarchy: `22px` cards, `18px` compound input pill containers, `16px` textareas and alerts, `14px` primary/secondary buttons and question rows, `12px` avatar and mobile radii, `10px` header brand mark, `8px` score badges, `999px` small pills and step bars.

## Components

**Buttons.** 48px target (`38px` pill variant for header actions and example chips), `14px` radius (`999px` for small pills), `600` weight. Primary uses Crimson (`#e11d27`) shifting to Coral (`#ff3b4e`) on hover (`@media (hover: hover) and (pointer: fine)`), press scale `0.97` over `160ms`; disabled uses `#222226` fill with `#9a9a9f` text (no opacity reduction).

**Compound Topic/Goal Field.** Recessed `#0f0f11` container (`18px` radius) holding a transparent input and primary submit button, with a coral `:focus-visible` ring on keyboard focus.

**Recorder.** 112px ring counting down from 2:00 with coral progress stroke, steady coral dot while recording, live input meter, and 4-second silence warning.

## Do's and Don'ts

### Do:
- **Do** honour `prefers-reduced-motion`: drop spatial movement while preserving opacity/color feedback and instant `CountUp` values.
- **Do** constrain prose containers to `66ch–68ch` for readability.
- **Do** gate `:hover` rules under `@media (hover: hover) and (pointer: fine)` and maintain `>= 4.5:1` contrast across all text and disabled controls.

### Don't:
- **Don't** add box-shadows, nested cards, eyebrows/step labels above headings, or layout-shifting hover lifts.
- **Don't** use `outline: none` without a `:focus-visible` ring replacement.
- **Don't** show raw model or HTTP errors to the user; state what failed and the next step.
