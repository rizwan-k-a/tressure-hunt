# Swiss-80s Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the interim poster kit with the Swiss-80s Office Sitcom design system: exact tokens, Google fonts, CSS-only stages A–D, cutout slots, and a restyled game UI.

**Architecture:** Tokens live in one file (`app/design/palette.css`) and every other stylesheet reads only `var(--…)`. Fonts load through `next/font/google` in `app/layout.js` and are exposed as CSS variables. Stages are pure CSS (`app/design/stages.css`) rendered by a `Stage` component in `app/design/geometry.js`; the existing `Scene`/`Poster` exports keep their names and props so `app/hunt.js` changes stay small.

**Tech Stack:** Next.js 16 App Router, React 19, plain CSS, `node --test`.

**Spec:** `DESIGN.md` (repo root); context in `docs/CONTEXT.md`.

## Global Constraints

- No `npm install`, no new dependencies. `next/font/google` ships with `next`.
- Plain JavaScript and plain CSS: no TypeScript, no Tailwind.
- Exact hex values: paper `#F2EFE4`, newsprint `#E4E0D3`, ink `#1C1D1B`, slate `#52534F`, cyan `#5AB5AC`, coral `#D97E63`, cobalt `#3478C6`, ochre `#B68B38`, steel `#5B8BA0`, navy `#1D3C63`.
- Hex literals appear only in `app/design/palette.css` (exception: SVG data URIs for grain).
- `border-radius` ≤ `2px` everywhere (50% allowed only on the Stage B circle and status dots).
- `box-shadow` has zero blur: only `Xpx Ypx 0 color` forms.
- No `linear-gradient` / `radial-gradient` in backgrounds.
- Headlines Archivo 700/800/900, `letter-spacing: -0.03em`, `line-height: 0.95`; body DM Sans 400/500/700; timecodes IBM Plex Mono 500/600.
- Copyrighted reference images stay in `docs/design-reference/`, never in `public/` or the UI.

## Review Focus

1. Cutout manifest entry with no file dropped in yet: the stage must render without a broken-image icon (test: `stageCutout` returns null when `src` is null).
2. Small phones (≤ 480px): stages keep their aspect ratio and the stage-map wraps; manual check on the preview.
3. Focus visibility on cobalt primary buttons: outline must contrast with both paper and cobalt (ochre outline, `3px`).
4. Fonts failing to load (offline LAN fallback): every font variable has a system fallback stack.
5. Admin and leaderboard tables on newsprint: header rows remain distinguishable (ink 2px rule under `thead`).

---

### Task 1: Tokens, DESIGN.md and the guardrail test

**Files:**
- Create: `DESIGN.md`, `test/design.test.mjs`
- Modify: `app/design/palette.css`

**Interfaces:**
- Produces CSS variables: `--paper --newsprint --ink --slate --cyan --coral --cobalt --ochre --steel --navy`, plus `--shadow-hard: 4px 4px 0 var(--ink)`, `--rule: 2px solid var(--ink)`, `--display --sans --mono` (font stacks reading `--font-archivo`, `--font-dm-sans`, `--font-plex-mono`). Legacy names (`--white --panel --muted --line --teal --blue --mustard --aqua --gold --dark-gold --green --red …`) stay as aliases of the new tokens.

- [ ] Step 1: write `test/design.test.mjs` with `palette defines exact tokens` (regex `--paper:\s*#F2EFE4` etc., case-insensitive, all ten), `no hex outside palette` (scan `app/**/*.css` except `palette.css`, ignoring `url(` data URIs), `radius at most 2px` (every `border-radius` value is `0`, `2px`, `0px`, or `50%` inside `.stage-b__circle`/`.live`), `shadows have no blur` (every `box-shadow` matches `/^(none|var\(--shadow-hard\)|-?\d+(px|rem)? -?\d+(px|rem)? 0 [^,]+)$/`), `no gradients`.
- [ ] Step 2: `node --test test/design.test.mjs` → FAIL (old palette).
- [ ] Step 3: rewrite `palette.css`; write `DESIGN.md` from the brief.
- [ ] Step 4: run again → the palette test passes; the others still fail until Task 3.
- [ ] Step 5: commit.

### Task 2: Fonts in the layout

**Files:** Modify `app/layout.js`; test in `test/design.test.mjs`.

- [ ] Step 1: test `layout loads the three Google fonts`: source contains `from 'next/font/google'`, `Archivo(`, `DM_Sans(`, `IBM_Plex_Mono(`, weights `['700', '800', '900']`, `['400', '500', '700']`, `['500', '600']`, variables `--font-archivo`, `--font-dm-sans`, `--font-plex-mono`, and imports `./design/stages.css`.
- [ ] Step 2: run → FAIL.
- [ ] Step 3: implement; `display: 'swap'`, `subsets: ['latin']`; put the three `.variable` classes on `<html>`.
- [ ] Step 4: run → PASS. Commit.

### Task 3: Restyle the global stylesheet

**Files:** Modify `app/style.css`, `app/design/geometry.css`.

- [ ] Step 1: remove `style.css`'s own `:root` block and hard-coded hexes; map every colour to tokens. Buttons: radius 0, `--rule`, `--shadow-hard`, hover translate(-1px,-1px). `.primary` cobalt on paper text. Headlines `--display` per constraints. Header: paper background, 2px ink rule, swatch bar. Footer: navy bar with paper text. Panels: paper, 2px ink border, hard shadow. Grain: `body::after` fixed SVG `feTurbulence` at `opacity: .04`, `pointer-events: none`.
- [ ] Step 2: `node --test test/design.test.mjs` → all PASS.
- [ ] Step 3: commit.

### Task 4: CSS stages A–D and cutout slots

**Files:**
- Create: `app/design/stages.css`, `app/design/posters.js`, `public/posters/{conference,watercooler,rooftop,blinds}/.gitkeep`, `public/posters/README.md`
- Modify: `app/design/geometry.js`

**Interfaces:**
- `posters.js`: `export const cutouts = { a: { src: null, alt: '' }, b: …, c: …, d: … }`; `export function stageCutout(stage) → { src, alt } | null` (null when `src` is null or the stage is unknown).
- `geometry.js`: `export function Stage({ stage = 'a', className = '', children })`; `Scene({ variant, className })` maps `floor→'a'`, `cooler→'b'`, `rooftop→'c'`, `boardroom→'d'` and renders `Stage`; `sceneFor(stage)` unchanged; `Poster` keeps its props and renders the number in mono; `ColorBar` defaults to `['var(--ink)', 'var(--newsprint)', 'var(--cobalt)']`.
- Stage markup: `<div class="stage stage-{x}" aria-hidden>` with child spans: A `stage-a__floor` (cobalt ellipse via radius 50% on a wide span clipped by the stage — allowed exception) ; B `stage-b__circle`, `stage-b__floor` (`clip-path: polygon(0 62%, 100% 78%, 100% 100%, 0 100%)`); C sky background steel, `stage-c__wall` `clip-path: polygon(0 82%, 100% 22%, 100% 100%, 0 100%)` newsprint, `stage-c__seam` 2px ink lines rotated to the wall angle, `stage-c__seam--v` vertical hairline; D `stage-d__blinds` (repeating stacked bars `height: 8px; gap: 6px` built with `display: grid` of 9 spans) and `stage-d__plinth` navy bottom 18%. Optional `<img class="stage__cutout">` when `stageCutout` returns a value.

- [ ] Step 1: tests `stageCutout returns null until a file is set` and `stages.css defines stage-a..d` and `poster folders exist`.
- [ ] Step 2: run → FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run → PASS; also `node --test test/game.test.mjs test/storage.test.mjs` still PASS. Commit.

### Task 5: Broadcast details in the UI

**Files:** Modify `app/hunt.js`.

- [ ] Step 1: header shows a `REC ●` timecode in mono once the event is live (elapsed `HH:MM:SS` from `data.startedAt`), case numbers render as `/05`-style mono; login hero uses Stage A, leaderboard banner Stage D; Team file uses `sceneFor`. Credits row in the footer as three-line DM Sans `0.7rem` columns (Coordinator / Teams / Event).
- [ ] Step 2: `node --test test/design.test.mjs test/game.test.mjs test/storage.test.mjs` → PASS.
- [ ] Step 3: commit, push, open PR, check the Vercel preview build and look at `/`, `/leaderboard`, `/admin` at 1280px and 390px.
