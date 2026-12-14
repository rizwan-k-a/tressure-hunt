# Swiss-80s Office Sitcom Design System

The visual language of The Sentence Hunt: a mid-century Swiss film poster, printed on warm paper, watched on an 80s office TV. Flat colour planes, one heavy grotesque headline, tiny credit columns, and broadcast timecodes. Tokens live in `app/design/palette.css`; stages in `app/design/stages.css`; components in `app/design/geometry.js`.

## 1. Colour palette

| Token | Name | Hex | Use |
|---|---|---|---|
| `--paper` | Archival Paper | `#F2EFE4` | Primary canvas, poster border |
| `--newsprint` | Warm Newsprint / Matting | `#E4E0D3` | Secondary surface, stage walls, table headers |
| `--ink` | Printer's Ink | `#1C1D1B` | Text, borders, hairlines, hard shadows |
| `--slate` | Muted Slate Ink | `#52534F` | Metadata, billing, captions |
| `--cyan` | Dunder Cyan / Teal | `#5AB5AC` | Watercooler circle, highlights, success |
| `--coral` | Terracotta Coral | `#D97E63` | Floor plane, warm contrast, errors |
| `--cobalt` | Corporate Cobalt Blue | `#3478C6` | Conference floor, primary action |
| `--ochre` | Safety Mustache Ochre | `#B68B38` | Venetian blind bars, warnings, focus ring |
| `--steel` | Steel Roof Blue-Grey | `#5B8BA0` | Architectural sky, headers |
| `--navy` | Deep Navy Base | `#1D3C63` | Footer bar, dark surface |

Rules:
- Raw hex values appear only in `palette.css`. Everything else uses `var(--token)`.
- One accent dominates each screen. A stage picks its accent; UI chrome stays paper, newsprint and ink.
- Text on cobalt, navy or steel is `--paper`. Text on paper, newsprint, cyan, coral or ochre is `--ink`.

## 2. Typography

All free Google Fonts, loaded with `next/font/google` in `app/layout.js` and exposed as `--font-archivo`, `--font-dm-sans`, `--font-plex-mono`. Use the stacks `--display`, `--sans`, `--mono`.

| Role | Family | Weights | Settings | Used for |
|---|---|---|---|---|
| Masthead and headlines | Archivo | 700, 800, 900 | `letter-spacing: -0.03em; line-height: 0.95` | Titles, level headers, primary buttons |
| Body, dialogue, billing | DM Sans | 400, 500, 700 | Body `1rem/1.5`; cast billing `0.7rem/1.2` | Dialogue boxes, UI controls, 3-line credit columns |
| Broadcast | IBM Plex Mono | 500, 600 | Numbers only | `REC ●`, `/05`, `201`, timers, scores, counts |

Rules:
- Labels are plain sentence case in DM Sans. No tracked-out ALL-CAPS eyebrows, no arrows appended to buttons.
- One headline per screen, set big and tight, ranged left (or right, like the posters, when the stage sits below).
- Credits come in columns of three short lines, never a paragraph.
- Numbers that count or time something are mono. A case number reads `/05`.

## 3. Poster geometry and layout

**Framing.** Pages sit on paper. Sections are divided by `2px solid var(--ink)` rules on a Swiss grid. The header carries a colour-swatch bar top-left: three blocks `2.2rem × 0.375rem`, typically ink / newsprint / cobalt.

**Stages.** Backdrops are pure CSS shapes, no gradients, no images required. Each stage accepts an optional cutout PNG.

| Stage | Class | Build | Cutouts folder |
|---|---|---|---|
| A, Conference Room | `.stage-a` | Newsprint upper wall; cobalt floor as a huge ellipse rising from the bottom edge | `public/posters/conference/` |
| B, Watercooler | `.stage-b` | Newsprint backdrop; large cyan circle (`border-radius: 50%`); coral floor polygon angled up to the right | `public/posters/watercooler/` |
| C, Rooftop | `.stage-c` | Steel sky; diagonal newsprint concrete wall (`clip-path: polygon(...)`); ink structural seam lines | `public/posters/rooftop/` |
| D, Blinds | `.stage-d` | Ochre bars `height: 8px`, `gap: 6px` over newsprint; navy bottom plinth | `public/posters/blinds/` |

Game mapping (`sceneFor` in `geometry.js`): vault and network checkpoint use C, the final circuit uses A, the endgame uses B, case files rotate through all four.

**Atmosphere (modern 80s broadcast).**
- Paper grain overlay over the whole page at `opacity: 0.04`, non-interactive.
- Hard drop shadows only: `4px 4px 0 var(--ink)` (`--shadow-hard`) on cards and buttons.
- Corners: `border-radius: 0`, `2px` at most. Only the stage B circle and status dots are round.
- Broadcast marks in mono: `REC ●` with elapsed time in the header while the hunt is live; stage numbers like `/05`.

## 3b. Round 1 signatures (premium, deadpan)

- **Cold open (login).** A full-bleed flat ink stage, lit by three ochre "studio light" streaks (2px, fading 100/60/30%). A giant Archivo 900 "Round 1." in paper, one deadpan line of copy, big mono stats, and a paper sign-in card with an 8px ochre hard shadow and a full-width ink button. The CRED-like premium feel comes from contrast, scale and space, not gradients.
- **Lower-third chyron (team header).** The mockumentary talking-head caption: an ink block with a 12px cobalt edge and an ochre hard shadow, the desk name in Archivo 900 and "Desk 4, Question Set 2, Round 1" beneath. This is the one comic flourish; keep everything around it quiet.
- **Copy voice.** Dry office deadpan, short sentences, plain verbs. Buttons say exactly what happens: "Clock in", "Open the console", "Unlock final circuit".

## 4. Components

- **Button.** Paper fill, 2px ink border, hard shadow, square corners. Hover lifts `-1px,-1px`; active drops onto its shadow. Primary is cobalt with paper text and Archivo 800.
- **Panel.** Paper, 2px ink border, hard shadow. Eyebrow label in mono above an Archivo headline.
- **Notice.** Newsprint with a 6px left bar: cyan for success, coral for errors, ochre for warnings.
- **Table.** Newsprint header row with a 2px ink rule beneath it; 1px ink hairlines between rows.
- **Focus.** `3px solid var(--ochre)` outline, offset `3px`.

## 5. Anti-slop guardrails

Enforced by `test/design.test.mjs`:
- No raw hex outside `palette.css`.
- No `border-radius` above `2px` (except `50%` on circles).
- No blurred `box-shadow`.
- No gradients.

Also:
- No pill buttons, no glassmorphism, no emoji icons, no stock illustrations.
- No more than one accent block per component.
- Do not invent new colours. If a shade is missing, use a token at a different size, not a new value.

## 6. Cutouts

Drop transparent PNGs of your own (or licensed) figures into `public/posters/<stage>/`, then set `src` in `app/design/posters.js`. Until then stages render with geometry alone. The reference posters and stills in `docs/design-reference/` are third-party copyrighted works for design reference only: never move them into `public/` or ship them in the UI.

**Elevation in dark mode (Set 2).** What is in front is lighter, as if closer to the light: page `--canvas` (darkest) < cards `--card` < raised pieces on a card (inputs, buttons, passages, notices, charts) `--raised` < top pieces and pop-ups `--overlay` (lightest). The Set 1 light theme keeps paper surfaces with hard shadows.
