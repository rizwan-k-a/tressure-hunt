# Pixel Journal Design System

The visual language of The Sentence Hunt since 15 Dec: Rizu's "General Intelligence Company" journal (hairlines, soft shadows, glass cards, frosted pill nav), turned into a game. Chroma waves flow behind every page, pixel flowers and Office desk props (paper clips, staplers, mugs, sticky notes, pencils) sit on top of them, and glass panels hold the game. Titles, the HUD and numbers use a pixel font; reading text stays in Inter. Set 1 reads the journal by day (light); Set 2 reads it by firelight (dark). Both share one language, and anyone can switch with the Light/Dark toggle in the header. Tokens live in `app/design/palette.css`; components in `app/style.css` and `app/design/geometry.js`.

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

**Art palettes.** Waves (`--wave-*`), particle dots (`--dot-*`), pixel props (`--px-*`), sand (`--sand`) and the stage plates (`--plate`, `--sky`, `--lake`, `--ember`, `--flame`) have their own tokens. Painting colours never style UI chrome; the only warm UI notes are `--ember` for hearts and errors and `--flame` for collected words and the lit bulb.

Rules:
- Raw colour values (hex, rgb) appear only in `palette.css`.
- One accent per screen: signal blue. Everything else is ink on parchment.

## 2. Typography

Loaded with `next/font/google` in `app/layout.js`: **Pixelify Sans** 400–700 as `--font-pixel` (stack `--display`, also the particle title and sand chart labels) and **Inter** 400/500/600 as `--font-sans` (stacks `--sans`, `--mono`). Passages, prompts and rules are Inter, never the pixel font.

| Role | Settings |
|---|---|
| Display (team name, headings, HUD numbers) | Pixelify Sans 600, no negative tracking |
| "Round 1." on the login | Particle text: the word sampled into dots in a green, blue, pink, purple sweep (`--dot-1` to `--dot-4`); dots fly in and scatter from the pointer |
| Passages, ledes, prompts | Inter 400 at 1.05–1.1rem, line-height 1.55–1.65 |
| Interface, labels | Inter 400/500 at 13–18px, `letter-spacing: -0.01em`; labels are 500 |
| Numbers | Inter with tabular figures; big counts and the HUD use Pixelify Sans |

No ALL-CAPS labels, no arrows on buttons, ligatures off in display type.

## 2b. Backdrop and game layout

- **Chroma waves** (`app/design/waves.js`): a small WebGL shader, half resolution, about 30 fps, with grain. Colours `--wave-1` to `--wave-4`: violet-black to lavender by night, lilac to white by day. It redraws when the theme changes and stops for reduced motion.
- **Cursor wave** (`app/design/cursorwave.js`): a grid of tiny coloured dots, squares, diamonds and triangles that swell into a ripple around the pointer. It draws only while the pointer moves, then settles into one static frame.
- **Pixel field** (`app/design/pixels.js`): sprites drawn from character maps, one rect per pixel, `shape-rendering: crispEdges`. Flowers stand on a grass line along the bottom and sway in 4 steps; props bob in steps.
- **Glass panels**: `--panel-glass` (86% white by day, 84% night) with a 12px blur so the waves show through without hurting reading.
- **Game layout**: full width (up to 104rem). A HUD strip on top holds the team name, files, time and hearts beside the challenge track and progress bar. Below, three columns: word locker and withdraw on the left, the case file in the middle, house rules on the right (two columns under 1180px, one under 730px). Inside the case file, the task sits beside the answer box and clues (`.play-split`).
- **Sand chart** (`app/design/sand.js`): each bar is a glass tube that fills with pixel grains of sand poured from above; the value is printed over each tube. Used for the chart question in each set.
- **Picture puzzle**: drag any piece onto any square to swap them (mouse or touch), or tap two squares; a lifted ghost follows the pointer.

**Performance rules.** Waves run at 24 fps (15 fps on 4-core machines or narrow screens) at half resolution and stop when the tab is hidden. The cursor wave, particle title and sand chart only animate while something moves, cap device pixel ratio (1.5 / 2 / 2) and stop otherwise. The backdrop components are memoised so the one-second clock never re-renders them. Panel blur is 8px. Reduced motion turns every loop off.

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
- **Login.** The particle "Round 1." title and the intro (on glass) on the left, the glass sign-in card on the right, all over the chroma waves and the pixel flowers.
- **Team byline.** The team name in the pixel font with a 2px signal rule on its left, inside the HUD.
- **Passages.** An excerpt with a 2px signal rule, linen ground, Inter body.
- **Notifications.** Frosted cards slide in at the bottom right when a heart is spent, a clue opens or a case file closes, then slip away after about five seconds (`aria-live="polite"`).
- **Motion.** Moving to the next question is a slow page turn (1s rise with a soft blur). Options and passages follow in a short stagger. Reduced motion turns all of it off.

## 5. Guardrails

Enforced by `test/design.test.mjs`: exact palette tokens; the radius scale; both themes define every role; raw colours only in the palette; radii only from the scale; shadows only from tokens or inset rings; palette shadows stay soft; no CSS gradients (the SVG painting has its own); Pixelify Sans and Inter in the layout; the backdrop layers sit behind the page and stop for reduced motion.

## 6. Stage plates and cutouts

Stage plates A–D (`app/design/stages.css`) are CSS-only paintings in the painting palette. Drop transparent PNGs of your own (or licensed) figures into `public/posters/<stage>/`, then set `src` in `app/design/posters.js`. The reference posters and stills in `docs/design-reference/` are third-party works for design reference only: never move them into `public/` or ship them in the UI.
