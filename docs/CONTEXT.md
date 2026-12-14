# The Sentence Hunt: full project context

Read this before changing anything. It is the single brief for a person or an agent picking up the project. Last checked: 14 December 2026.

## 1. What the app is

The Sentence Hunt (Scranton Edition) is a laptop-based team race for a live office event. Teams clear 13 challenges (a sliding vault, ten quiz "case files", a network checkpoint, a logic circuit) and each clear reveals one word of a hidden sentence. Teams arrange the 13 words and submit the sentence; the first correct team wins the Golden Ticket. Each team has 3 hearts that buy clues. Full rules are in `README.md` and `Sentence_Hunt_Game_Plan.pdf`.

| Route | Who | What |
|---|---|---|
| `/` | Teams | Badge login, progress map, current challenge, word locker, endgame |
| `/admin` | Coordinator | Start event, approve checkpoints, issue final PINs, verify bottle flips |
| `/leaderboard` | Projector | Live standings, polls every 3 s |
| `/api/game` | Server | `GET` state, `POST` actions; all answers are validated server-side |

## 2. Stack

- **Next.js 16 (App Router), React 19, plain JavaScript** (`.js` / `.mjs`, no TypeScript). There is no `layout.tsx`; the layout is `app/layout.js`.
- **Plain CSS, no Tailwind.** Styles: `app/style.css` (layout and components), `app/design/palette.css` (tokens), `app/design/geometry.css` + `geometry.js` (poster scenes).
- **Storage:** Supabase (Postgres via the Data API, RPC functions in `supabase/schema.sql`) in the cloud; `node:sqlite` locally. Logic in `lib/storage.mjs`; game rules in `lib/game.mjs`, `lib/questions.mjs`, `lib/puzzles.mjs`.
- **Auth:** server-configured team passwords (`HUNT_TEAMS`) and signed HTTP-only cookies. No Supabase Auth.
- **Tests:** `node --test`. `test/game.test.mjs` and `test/storage.test.mjs` need no packages; `test/recovery.test.mjs` needs `@electric-sql/pglite` (a dev dependency).
- **Hosting:** Vercel project `the-golden-ticket` (team "rizwan-k-a's projects"), production branch `main`, domain `the-golden-ticket-rho.vercel.app`. `vercel.json` forces the `nextjs` framework.
- **Working rules from Rizu:** don't search outside the workspace; don't run `npm install`. Fonts come from `next/font/google`, which ships with Next and needs no new package.

## 3. History

| When (UTC) | What |
|---|---|
| 12 Dec | PR #1 "Supreme doodle": the full web app, README and game plan |
| 12 Dec 11:58 | First production deploy failed: `STATIC_BUILD_NO_OUT_DIR` (project preset was "Other") |
| 12 Dec | `vercel.json` added to force Next.js; deploys succeed from then on |
| 12 Dec | Storage accepts `SUPABASE_SECRET_KEY` as well as the legacy service-role key |
| 13 Dec | Original office SVG art (`public/art/`), then the first geometric poster kit (`app/design/`) |
| 14 Dec 05:14 | PR #2: heart clues in every challenge, README spoilers hidden. Current production |
| 14 Dec | A Copilot session tried to write `DESIGN.md`, the stylesheets and `layout` for the Swiss-80s redesign; the writes and a webfont install were denied, so nothing landed |

## 4. Problems found

### 4.1 Production cannot reach storage (blocks the event)
- Vercel runtime errors on `/api/game`: 99 failures from 12 Dec 12:32 to 14 Dec 05:36. Message: `Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) for cloud operation.` Players see "Game storage is unavailable".
- The Supabase integration added its variables (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, publishable/anon keys, `POSTGRES_*`) on **14 Dec 05:20**, about 7 minutes **after** the current production deploy (05:14). Vercel only applies variables at build time for a deployment, so production has never seen them. **Fix: redeploy `main`.**
- **`HUNT_TEAMS`, `HUNT_ADMIN_PASSWORD`, `HUNT_SESSION_SECRET` and `HUNT_EVENT` are not set in Vercel at all.** After the redeploy, the error will change to "Configure HUNT_TEAMS and HUNT_ADMIN_PASSWORD…". Set them in Vercel → Settings → Environment Variables (Production) before redeploying. See README "Deploy to Vercel".
- The integration also created `NEXT_PUBLIC_SUPABASE_*` variables. The app doesn't use them, and they hold only publishable keys, so they are harmless. Never give a secret key a `NEXT_PUBLIC_` prefix.

### 4.2 Supabase schema not verifiable yet
- The Supabase connector sees the organization "The tressure hunt" but lists **no projects** in it. The database was created through the Vercel Marketplace integration, which lives in a Vercel-managed organization that this connector can't open. So tables, advisors and logs could not be checked.
- **Confirmed: the schema is not applied.** The PR #3 preview (built after the variables were added) reaches Supabase and gets `Storage request hunt_load failed (404)`. So the credentials work; the tables and functions are missing. Fix: open the database from Vercel → Storage → the Supabase store → "Open in Supabase", then SQL Editor → paste `supabase/schema.sql` → Run.

### 4.3 Deployment protection
- Vercel Authentication (SSO) protects every deployment except custom domains. Teams opening the `.vercel.app` URL will be asked to log in to Vercel. Before the event, either add a custom domain or turn protection off for production in Settings → Deployment Protection.

### 4.4 Project settings drift
- The Vercel project's own Framework Preset still says none ("Other"); `vercel.json` overrides it. Setting the preset to Next.js in the dashboard removes the dependency on that file.
- Node in Vercel is 26.x; `package.json` asks for `>=22.13.0`. Fine, but rehearse on the same major you'll use for the LAN fallback.

### 4.5 Earlier redesign attempt
- The Swiss-80s redesign never landed (see History). `DESIGN.md` did not exist. The pasted brief was cut off after the paper and ink colours; the full palette is now in section 5 and in `DESIGN.md`.

### 4.6 Reference images
- The 8 reference images (5 fan posters, 3 show stills) are copyrighted works by others. At Rizu's request they are in git under `docs/design-reference/` (outside `public/`, so the site never serves them). The repo is still **public**; Rizu plans to make it private. The game itself uses only original CSS geometry plus cutouts Rizu supplies under `public/posters/`.

## 5. Swiss-80s Office Sitcom design system (summary)

The full spec, with rules and examples, is `DESIGN.md` in the repo root. Key values:

| Token | Hex | Role |
|---|---|---|
| Archival Paper | `#F2EFE4` | Primary canvas, outer border |
| Warm Newsprint | `#E4E0D3` | Secondary surface, stage walls |
| Printer's Ink | `#1C1D1B` | Text, borders, hairlines, hard shadows |
| Muted Slate Ink | `#52534F` | Metadata, billing |
| Dunder Cyan | `#5AB5AC` | Watercooler circle, highlights |
| Terracotta Coral | `#D97E63` | Floor plane, warm contrast |
| Corporate Cobalt | `#3478C6` | Conference floor, primary action |
| Safety Ochre | `#B68B38` | Venetian blinds, warnings |
| Steel Roof Blue-Grey | `#5B8BA0` | Sky, headers |
| Deep Navy | `#1D3C63` | Footer bar, dark surface |

Type: **Archivo** 700/800/900 (headlines, `-0.03em`, line-height `0.95`), **DM Sans** 400/500/700 (body, dialogue, cast billing at `0.7rem`/`1.2`), **IBM Plex Mono** 500/600 (timecodes, `REC ●`, `/05`, scores).

Geometry: 2px ink grid dividers, colour-swatch bar top-left, CSS-only stages A (conference), B (watercooler), C (rooftop), D (blinds), paper grain at `0.04`, hard `4px 4px 0 #1C1D1B` shadows, radius `0`–`2px`, no blurred shadows, no gradients, no pills.

## 6. Reference images (private)

Stored in `docs/design-reference/` (and a copy in the project's private files):

| File | Shows | Informs |
|---|---|---|
| `ref-01-conference-blue-floor.jpg` | Cast at round table on a curved cobalt floor | Stage A, swatch bar ink/paper/cobalt, cast billing columns, `/2005` |
| `ref-02-watercooler-teal-circle.jpg` | Two figures at a cooler, teal circle, angled coral floor | Stage B |
| `ref-03-conference-ochre-blinds.jpg` | Ochre blind bars, navy plinth, `201`, `/05` | Stage D, footer billing |
| `ref-04-rooftop-diagonal-wall.jpg` | Diagonal concrete wall, teal sky, seam lines | Stage C |
| `ref-05-rooftop-steel-sky.jpg` | Full steel-blue sky with title over it | Stage C variant, header on colour |
| `photo-01-conference-room.jpg` | Source still for ref-03 | Cutout source |
| `photo-02-rooftop.jpg` | Source still for ref-04/05 | Cutout source |
| `photo-03-megaphone.jpg` | Source still for the megaphone figure | Cutout source |

## 7. Round 1 requirements (from Rizu, 14 Dec)

- This event is **Round 1**.
- Login: 16 fixed Office-character usernames, no passwords, no sign-up.
- The coordinator password is needed only at challenge 12, typed on the team's laptop. This replaces the checkpoint approval and the PIN flow.
- Each team's timer and leaderboard entry starts at its first login. The timer stops once all clues are done.
- The full spec and a paste-ready prompt for GitHub Copilot are in `docs/COPILOT_PROMPT.md`.

## 8. Next steps

1. Rizu: set the `HUNT_*` variables, apply the schema, then redeploy `main` (section 4.1–4.2).
2. Build the design system on branch `claude/project-thread-yy197i`, plan in `docs/superpowers/plans/2026-12-14-swiss-80s-design-system.md`.
3. Drop cutout PNGs into `public/posters/<stage>/` and enable them in `app/design/posters.js`.
4. Rehearsal event on the preview deployment.
