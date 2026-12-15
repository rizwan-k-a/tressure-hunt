# Literary Journal Design System

The visual language of The Sentence Hunt since 15 Dec (Rizu's "General Intelligence Company" reference): a literary journal read beside a bonfire. Parchment pages, a light display serif with tight tracking, hairline borders, soft shadows and one painted plate on the login. Set 1 reads the journal by day (light); Set 2 reads it by firelight (dark). Both share one language, and anyone can switch with the Light/Dark toggle in the header. Tokens live in `app/design/palette.css`; components in `app/style.css` and `app/design/geometry.js`.

## 1. Colour

| Token | Hex | Use |
|---|---|---|
| `--parchment` | `#FEFFFC` | Page canvas (light) |
| `--paper-white` | `#FFFFFF` | Cards |
| `--linen` | `#F9FAF7` | Inputs, raised pieces |
| `--ink-black` | `#171717` | Text |
| `--graphite` | `#2C2C2C` | Headlines |
| `--charcoal` | `#444141` | Long-form body, passages |
| `--ash` | `#646464` | Secondary text |
| `--fog-grey` | `#B4B8B4` | Disabled |
| `--mist` | `#DEE2DE` | Hairline borders |
| `--twilight` | `#282834` | Secondary outlined buttons |
| `--dusk` | `#1F1F29` | The only filled button |
| `--signal` | `#41A1CF` | Outlined calls to action, focus, selected state. Never a filled button |
| `--cerulean` | `#0081C0` | Accent text (case numbers, links) |

**Night journal (Set 2).** `--night` canvas < `--night-card` < `--night-raised` < `--night-overlay`: what is in front is lighter, as if closer to the fire. Hairlines `--night-rule`, text `--night-ink`. The filled button inverts to parchment with dusk text.

**Roles.** Components use roles, never palette names: `--canvas`, `--card`, `--raised`, `--overlay`, `--inset`, `--line`, `--ink`, `--head`, `--body`, `--muted`, `--outline`, `--accent`, `--accent-ink`, `--accent-wash`, `--fill`, `--on-fill`, `--danger`, `--highlight`, `--glass`. `:root` holds the night values and `:root.theme-light` the day values.

**Paintings.** The hero painting, stage plates and landscape use their own palette (`--sky`, `--lake`, `--ember`, `--flame`, the day and dusk sky stops, the hills). The hero sky swaps from day to dusk with the theme. Painting colours never style UI chrome; the only warm UI notes are `--ember` for hearts and errors and `--flame` for collected words and the lit bulb.

Rules:
- Raw colour values (hex, rgb) appear only in `palette.css`.
- One accent per screen: signal blue. Everything else is ink on parchment.

## 2. Typography

Loaded with `next/font/google` in `app/layout.js`: **Fraunces** 400/500 as `--font-serif` (stack `--display`) and **Inter** 400/500/600 as `--font-sans` (stacks `--sans`, `--mono`).

| Role | Settings |
|---|---|
| Display (h1, "Round 1.", team name) | Fraunces 400, `letter-spacing: -0.04em`, line-height 0.92–1.05 |
| Headings | Fraunces 400, `-0.03em`; about 27/40/48/54px |
| Passages, ledes, collected words | Fraunces 400 at 1.1–1.2rem, line-height 1.5–1.65 |
| Interface, labels | Inter 400/500 at 13–18px, `letter-spacing: -0.01em`; labels are 500 |
| Numbers | Inter with tabular figures; big counts use Fraunces |

No ALL-CAPS labels, no arrows on buttons, ligatures off in display type.

## 3. Shape and depth

- Spacing on a 4px base.
- Radii come only from the scale: `--r-chip` 4px, `--r-button` 8px, `--r-card` 14px, `--r-surface` 24px (the login plate), `--r-pill` 50px (nav, tags), plus `50%` for dots.
- Shadows only from tokens: `--shadow-soft` (`0 2px 6px`, 8% black by day) and `--shadow-lift` for floating glass. Zero-blur inset rings mark the selected state.
- Hairlines: `1px solid var(--line)`.
- Max content width 1200px.

## 4. Components

- **Navigation.** A frosted pill (`--glass`, 14px backdrop blur, 1px edge, 50px radius) that stays at the top. The Light/Dark toggle is the filled pill at its right.
- **Buttons.** Outlined by default (1px `--outline`, 8px radius, Inter 500). `.primary` is the one filled button (dusk by day, parchment by night). `.ghost` is the signal-blue outlined call to action (clue buttons). `.danger` is outlined in ember.
- **Cards.** White on parchment, 1px mist hairline, 14px radius, soft shadow.
- **Login.** A 24px-radius painted plate: a sky (day blue or bonfire dusk), drifting clouds, three hills and the office park, each layer on its own parallax speed. "Round 1." and the intro sit in the open sky above the hills, so the painting never covers them. The sign-in card is frosted glass over the painting.
- **Team byline.** The team name in Fraunces with a 2px signal rule on its left.
- **Passages.** An excerpt with a 2px signal rule, linen ground, Fraunces body.
- **Notifications.** Frosted cards slide in at the bottom right when a heart is spent, a clue opens or a case file closes, then slip away after about five seconds (`aria-live="polite"`).
- **Motion.** Moving to the next question is a slow page turn (1s rise with a soft blur). Options and passages follow in a short stagger. Reduced motion turns all of it off.

## 5. Guardrails

Enforced by `test/design.test.mjs`: exact palette tokens; the radius scale; both themes define every role; raw colours only in the palette; radii only from the scale; shadows only from tokens or inset rings; palette shadows stay soft; no CSS gradients (the SVG painting has its own); Fraunces and Inter in the layout.

## 6. Stage plates and cutouts

Stage plates A–D (`app/design/stages.css`) are CSS-only paintings in the painting palette. Drop transparent PNGs of your own (or licensed) figures into `public/posters/<stage>/`, then set `src` in `app/design/posters.js`. The reference posters and stills in `docs/design-reference/` are third-party works for design reference only: never move them into `public/` or ship them in the UI.
