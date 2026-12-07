---
name: Productivity Wrapped 2026
description: The year of public building as a tap-through celebration on flat candy fields.
colors:
  ink: "#0a0a0a"
  surface: "#141414"
  surface-2: "#1f1f1f"
  text: "#ffffff"
  muted: "#8a8a8a"
  border: "rgba(255, 255, 255, 0.12)"
  primary: "#ffffff"
  primary-text: "#0a0a0a"
  accent: "#f53fd6"
  accent-text: "#0a0a0a"
  danger: "#ff3d81"
  success: "#39d353"
  candy-yellow: "#ffd249"
  candy-white: "#ffffff"
  candy-pink: "#ffc4ef"
  candy-cyan: "#a4f6f8"
  candy-orange: "#f9a21f"
typography:
  display:
    fontFamily: "Gabarito, Arial Rounded MT Bold, sans-serif"
    fontSize: "4rem"
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "DM Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 500
rounded:
  pill: "999px"
  card: "16px"
  block: "3px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-text}"
    rounded: "{rounded.pill}"
    padding: "12px 32px"
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-text}"
    rounded: "{rounded.pill}"
    padding: "12px 32px"
  input-handle:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "12px 20px"
---

# Design System: Productivity Wrapped 2026

Supersedes the earlier Night City record below in spirit: the approved direction is the Spotify mirror (`.hstack/ui/DESIGN.md`, approved 2026-12-05). This file restates it in the machine-readable spec for design-aware tools.

## Overview

**Creative North Star: "The Candy Light-Show"**

Each story beat owns one flat candy field; the app around it stays dark. Gabarito Black headlines, Figtree body, DM Mono only for handles and numbers. GSAP choreographs slide changes; an Aurora wash opens behind the hero and echoes behind the close, with faint CityGrid streets under both.

**Key Characteristics:**
- Flat candy story fields, black ink type, no gradients on fields.
- Pills for every control; hairlines for structure; 2.5px grid blocks.
- Progress is a light-bar in the slide gel; every figure opens evidence.

## Colors

One accent plus candy fields on a near-black room.

### Primary
- **Magenta button accent** (#f53fd6): primary actions on dark; black text.

### Secondary
- **Candy fields** (yellow #ffd249, white, pink #ffc4ef, cyan #a4f6f8, orange #f9a21f): one per story beat, black ink type on all.

### Neutral
- **Ink** (#0a0a0a): page ground.
- **Surface** (#141414): cards, panels.
- **Surface 2** (#1f1f1f): inputs, muted fills.
- **Text** (#ffffff), **Muted** (#8a8a8a, body copy only), hairline borders white at 12%.

### Named Rules
**The One Field Rule.** One flat candy color per slide; gels never mix on a slide and gradients never touch a field.

## Typography

**Display Font:** Gabarito 700–900 (with Arial Rounded fallback)
**Body Font:** Figtree 400–700
**Label/Mono Font:** DM Mono (handles, counts, tabular data only)

**Character:** Round, loud and celebratory for headlines; quiet and plain for everything else.

### Hierarchy
- **Display** (900, clamp to poster scale, 0.95): page and slide headlines, always uppercase.
- **Headline** (700, 24–36px): section titles, uppercase.
- **Title** (600, 18–20px): card and row titles.
- **Body** (400, 16–18px, 1.5): explanations, max 75ch.
- **Label** (mono 500, 12–14px): handles, counts, captions, progress fractions.

### Named Rules
**The Heading Speaks Rule.** No kicker above a heading; mono labels read as data.

## Layout

Centered celebration hero (headline, entry row, source chips), then the product: sample card plus proof rows. Page width 1200, desktop section padding 96, phone 64. The story is a fixed fullscreen overlay; the phone stacks everything single column.

## Elevation & Depth

Flat by default. Depth is glow only: the active progress segment glows in the slide gel; lit grid blocks carry a halo.

### Named Rules
**The Light Is the Depth Rule.** No soft gray shadows; if it isn't glowing, it's flat.

## Shapes

Pills for controls and chips (full radius), 16px cards, 2.5px grid blocks, hairline dividers between setlist rows.

## Components

### Buttons
- **Shape:** pill.
- **Primary:** white ground on dark, black text; on candy fields, black ground with white text.
- **Accent:** magenta reserved for the single loudest action per dark view.
- **Hover / Focus:** 150ms; 3px ring offset 3px, never removed.

### Chips
- **Style:** full pill, hairline border, mono 12px handle names.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** flat surface on dark; flat candy on the sample card (black text, no border).
- **Border:** hairline white/12 on dark, none on candy.

### Inputs / Fields
- **Style:** filled surface-2, pill, mono for handles.
- **Focus:** magenta ring; caret magenta.
- **Error / Disabled:** destructive text; disabled at 30–50% opacity, never clickable-looking.

### Navigation
- Text links with 3px underline offset; the Close control is an outline pill; icon-only actions get aria-labels.

### Signature: story slide
- Full-bleed candy, oversized display figure, setlist evidence rows, light-bar progress, GSAP expo-out entrance with staggered blocks.

### Signature: city blocks
- Strict-grid squares that ignite with activity; the brand motif on hero, heatmap and fetching screen.

### Signature: share studio
- 6 styles (poster, giant, grid, minimal, languages, rhythm) × 6 palettes (bubblegum, lime, cyan, butter, tangerine, midnight); text is always ink on its field. Swipeable preview, native Share with download fallback, Save image, per-slide cards list.

## Do's and Don'ts

### Do:
- **Do** let one gel own one slide, from background to progress to highlights.
- **Do** set numerals in mono or tabular figures wherever counts are compared.
- **Do** theme browser surfaces from the palette; honor reduced motion everywhere.
- **Do** label synthetic demo figures as synthetic.

### Don't:
- **Don't** build card grids of icon plus heading plus text.
- **Don't** use gradient text, glass panels, purple-blue gradients, or kickers above headings.
- **Don't** invent proof: every figure either links evidence or is labeled synthetic.
