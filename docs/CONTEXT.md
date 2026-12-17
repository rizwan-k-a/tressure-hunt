# The Sentence Hunt: full project context

Read this before changing anything. It is the single brief for a person or an agent picking up the project. Last checked: 14 December 2026. Merges Claude's own checks with GitHub Copilot's handover.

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
- **Plain CSS, no Tailwind.** Styles: `app/style.css` (layout and components), `app/design/palette.css` (tokens), `app/design/geometry.css` + `geometry.js` (hero painting, stage plates).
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
| 14 Dec | A Copilot session drafted the Swiss-80s redesign locally (`DESIGN.md`, `public/posters/`, `public/art/paper-grain.svg`, `<link>` Google Fonts in `layout.js`). It was never committed or built, and several writes were blocked. **PR #3 supersedes it: discard that local draft.** The same worktree has a stray uncommitted `randomBytes` import in `lib/storage.mjs`; revert it, don't commit it. |
| 14 Dec | PR #3 (Claude): Swiss-80s design system, this brief, then the Round 1 rules (section 7) |
| 15 Dec | Literary-journal restyle (DESIGN.md), painted login, bottom-right notifications, slow question transitions (PR 15) |
| 15 Dec | Game layout: full-width HUD and three columns, Pixelify Sans, chroma-wave background, pixel flowers and Office props, particle "Round 1." title, sand chart question in both sets (Set 2 Q07 replaced), drag-and-drop picture puzzle. React Bits Pro components were rebuilt in plain JS (no install, no licence key) |

## 3a. Game rules as built before Round 1 (from Copilot's handover, checked against `lib/game.mjs`)

- **Final sentence** (hard-coded in `lib/game.mjs`): 13 words. Three are fixed anchors: position 0 (earned at challenge 1), 6 (challenge 7), 12 (challenge 13).
- **Stages:** 1 sliding vault (3×3, unique shuffle per team, reset to that shuffle) · 2–6 quiz RQ1–RQ5 · 7 network puzzle (three terminal codes in order, then the combined key) · 8–12 quiz RQ6–RQ10 · 13 logic circuit (8 gates, exactly one valid placement of 2,916, 5 diagnostic rows) · 14 sentence reconstruction.
- **Quiz:** sets A (odd team numbers) and B (even) in `lib/questions.mjs`. Teams submit a number; the server takes its digital root (1–9) to pick a word from a 10-word passage. Wrong answers lock out for `min(wrong, 4) × 30` s.
- **Hearts:** 3 per team, never recovered. A heart buys the next clue on any challenge 1–13 (max 2 each), or skips the bottle flip after a wrong sentence. Quizzes give free clues from the 3rd wrong answer; with 0 hearts every miss unlocks the next clue.
- **Wrong sentence:** sets `flip`; the team spends a heart or does a bottle flip that the coordinator clears.
- **Physical games from the Word/PDF plan** (cup pyramid, silent line-up, paper ball toss) became the vault, network and circuit, because the brief asked for laptop-only play.
- **Before Round 1:** team badge + password from `HUNT_TEAMS`; coordinator "Start the hunt" set one global clock; challenge 7 needed coordinator approval; challenge 12 needed a coordinator-generated 6-digit PIN; ranking was earliest `finishedAt`, then progress, hearts, wrong answers, team id. Section 7 replaces these.

## 4. Problems found

### 4.1 Production cannot reach storage (blocks the event)
- Vercel runtime errors on `/api/game`: 99 failures from 12 Dec 12:32 to 14 Dec 05:36. Message: `Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) for cloud operation.` Players see "Game storage is unavailable".
- The Supabase integration added its variables (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, publishable/anon keys, `POSTGRES_*`) on **14 Dec 05:20**, about 7 minutes **after** the current production deploy (05:14). Vercel only applies variables at build time for a deployment, so production has never seen them. **Fix: redeploy `main`.**
- **`HUNT_TEAMS`, `HUNT_ADMIN_PASSWORD`, `HUNT_SESSION_SECRET` and `HUNT_EVENT` are not set in Vercel at all.** After the redeploy, the error will change to "Configure HUNT_TEAMS and HUNT_ADMIN_PASSWORD…". Set them in Vercel → Settings → Environment Variables (Production) before redeploying. See README "Deploy to Vercel".
- The integration also created `NEXT_PUBLIC_SUPABASE_*` variables. The app doesn't use them, and they hold only publishable keys, so they are harmless. Never give a secret key a `NEXT_PUBLIC_` prefix.

### 4.2 Supabase schema is missing
- The Supabase connector sees the organization "The tressure hunt" but lists **no projects** in it. The database was created through the Vercel Marketplace integration, which lives in a Vercel-managed organization that this connector can't open. So tables, advisors and logs could not be checked.
- **Confirmed: the schema is not applied.** The PR #3 preview (built after the variables were added) reaches Supabase and gets `Storage request hunt_load failed (404)`. So the credentials work; the tables and functions are missing. Fix: open the database from Vercel → Storage → the Supabase store → "Open in Supabase", then SQL Editor → paste `supabase/schema.sql` → Run.

### 4.3 Deployment protection
- Vercel Authentication (SSO) protects every deployment except custom domains. Teams opening the `.vercel.app` URL will be asked to log in to Vercel. Before the event, either add a custom domain or turn protection off for production in Settings → Deployment Protection.

### 4.4 Project settings drift
- The Vercel project's own Framework Preset still says none ("Other"); `vercel.json` overrides it. Setting the preset to Next.js in the dashboard removes the dependency on that file.
- Node in Vercel is 26.x; `package.json` asks for `>=22.13.0`. Fine, but rehearse on the same major you'll use for the LAN fallback.

### 4.4b Security and secrets
- **The repo is public and contains every answer**: the sentence, quiz numbers, network codes and circuit solution are in `lib/*.mjs` and the tests. Make the repo private before the event (Rizu plans to).
- Copilot reports a Supabase dashboard password was pasted into its chat. **Change that password.**
- With Round 1's no-password logins, the desk claim (section 7) is the only thing stopping one team from signing in as another.

### 4.4c Connectors
- Vercel connector works here (team `rizwan-k-a's projects`). It shows only one project linked to this repo, `the-golden-ticket`. Copilot mentioned a second project named `tressure-hunt`; it doesn't appear in this team.
- Supabase connector: still sees the organization "The tressure hunt" but **no projects** (rechecked 07:15 UTC). The database lives in the Vercel Marketplace integration's own organization. To let Claude apply the schema, connect the Supabase account that owns that project, or run `supabase/schema.sql` yourself (section 4.2).

### 4.5 Earlier redesign attempt
- Copilot's Swiss-80s draft never landed (see History). PR #3 implements the full spec instead. Leftovers that are now out of date: `public/art/*.svg` (no longer used by the UI; safe to delete when Rizu agrees) and `Sentence_Hunt_Game_Plan.docx/.pdf`, which still describe physical mini-games, hearts only at challenges 3/6/9/12, and print the full sentence.

### 4.6 Reference images
- The 8 reference images (5 fan posters, 3 show stills) are copyrighted works by others. At Rizu's request they are in git under `docs/design-reference/` (outside `public/`, so the site never serves them). The repo is still **public**; Rizu plans to make it private. The game itself uses only original CSS geometry plus cutouts Rizu supplies under `public/posters/`.

## 5. Pixel journal design system (summary, since 15 Dec)

The full spec is `DESIGN.md`. Rizu replaced the Swiss-80s look on 15 Dec with the "General Intelligence Company" reference: parchment `#FEFFFC`, white cards, mist `#DEE2DE` hairlines, a display serif, Inter for the interface, dusk `#1F1F29` as the only filled button, signal blue `#41A1CF` for outlined calls to action, 8px buttons, 14px cards, 24px login plate, 50px frosted pill nav, soft shadows. Set 2 is the same journal by firelight (dark). The Light/Dark toggle stays. Later on 15 Dec it became game-like: chroma waves behind every page, pixel flowers and desk props, Pixelify Sans for titles and the HUD, a particle-dot "Round 1.", full-width HUD plus three columns, a sand chart question per set and a drag-and-drop picture puzzle. Notifications slide in at the bottom right; the next question arrives with a slow page turn.

## 6. Reference images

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

## 7. Round 1 rules (from Rizu, 14 Dec; built in PR #3)

| Rule | How it works |
|---|---|
| Round label | UI says Round 1; default event key `scranton-2026-round-1` |
| Team login | Pick a character from a dropdown (Michael, Dwight, Jim, Pam, Andy, Angela, Kevin, Oscar, Stanley, Phyllis, Ryan, Kelly, Creed, Meredith, Toby, Darryl) and type your own team name (2–40 chars). The character is the theme, the team name is the registration. No password, no sign-up. Rejoining the same desk keeps the first team name. Odd numbers play set A, even set B. |
| Desk claim | The first laptop to clock in as a name holds it. Others see "This desk is taken". Signing out frees the desk; the coordinator can also release it from `/admin`. |
| Coordinator password | Needed only after challenge 12, typed on the team's laptop (`HUNT_ADMIN_PASSWORD`). Wrong tries wait 5 s and don't count as team mistakes. The challenge 7 approval and the PIN flow are gone. `/admin` still uses the same password. |
| Timer | Starts at the team's first clock-in (never reset). Stops when the team clears challenge 13 (all 13 words collected). The sentence step is after the clock. |
| Coordinator | Username `rzvaishnavi` + `HUNT_ADMIN_PASSWORD` (typing the username reveals the password box). There is no `admin` username. |
| Team screen | Shows the desk's question set (Set 1 = old set A, odd desks; Set 2 = set B, even desks), the round rules beside every challenge, a live `REC` clock, and the final clock time at the end. |
| Leaderboard | Coordinator-only (`/leaderboard` and `/admin`); the API never sends it to teams. Every team appears from its first clock-in. Order: progress (a solved sentence counts as 14), then clock time, then hearts left, then fewer wrong answers. The winner is the top team that has solved the sentence, so it is provisional until the others finish. |
| Environment | `HUNT_TEAMS` is no longer used. Still required: `HUNT_ADMIN_PASSWORD` (6+ chars, set in Vercel only), `HUNT_SESSION_SECRET` (32+ chars); optional `HUNT_ROUND` (default 1) and `HUNT_EVENT` (default `scranton-2026-round-N`). |
| Database | `hunt_state` holds the live game per event (one row per round). A trigger copies every started team into `hunt_teams` (event, round, character, team name, started at, ended at, clock seconds, files, hearts, wrong answers). `hunt_round_results` ranks them per round. New round: set `HUNT_ROUND=2` and redeploy. |

Open questions for Rizu: should the clock stop on the correct sentence instead? Should a winner be locked in when the first team finishes?

## 8. Next steps

1. Rizu: apply the schema, set `HUNT_ADMIN_PASSWORD`, `HUNT_SESSION_SECRET`, `HUNT_EVENT`, then redeploy (section 4.1–4.2). Make the repo private and change the leaked Supabase password (4.4b).
2. Build the design system on branch `claude/project-thread-yy197i`, plan in `docs/superpowers/plans/2026-12-14-swiss-80s-design-system.md`.
3. Drop cutout PNGs into `public/posters/<stage>/` and enable them in `app/design/posters.js`.
4. Rehearsal event on the preview deployment.

## Round 1 flow (Dec 14 revision)

- Unlock order (Dec 15): 1 first; then 2 to 6 in any order; all of 2 to 6 open 7; 7 opens 8 to 12 in any order; all of 8 to 12 open 13 (`tiers` in lib/game.mjs). The stage map switches between open challenges.
- Challenge 7 sends both sets to the entrance quadrangle. The WiFi password there has the numbers 39 or 84; either digit sum is 12, the position of the key word in each set's passage on screen (the 7th word of the sentence; checked against Vercel env `HUNT_GATE7_PASSWORD`).
- Challenge 13 (logic-gate circuit) opens only after 1 to 12 are all done; the sentence opens after 13.
- No coordinator codes during play. Teams pick Set 1 or Set 2 on the clock-in form (the venue tells them which); it can't change afterwards. The coordinator can correct a wrong pick in `/admin` until the team answers a sheet question.
- Set 1 plays on a light paper theme, Set 2 on the dark theme (whole page, circuit included). Light is the default (login, coordinator, Set 1); Set 2 starts dark. A Light/Dark toggle in the header lets anyone switch (desk managers decide), kept per laptop. Login is one screen: desk, set, team name. Parallax on background layers (off with reduced motion). Coordinator console has a Demo play: step through Set 1 or Set 2 with every clue and answer shown (admin-only data).
- Circuit clues each give one gate: the right gate and the wrong options (8 clues). G1 offers AND/XOR/OR so the five test rows admit exactly one placement. The diagram is live: wires carrying 1 glow green for the chosen test row, and each row shows a tick once the placed gates give its bulbs.
- Brand (Rizu, Dec 15): "Scranton Scattered" is the one name in the header and page title; the login title stays "Round 1.". Don't repeat Sentence Hunt / Scranton lines.
- Counting rule (shown beside every case file answer box and in the rules): add the digits of the answer (or take the option number / add the ticked numbers); the total is the word's position in the passage, first word = 1.
- Clues: case files have 2, the key (7) has 3 (third: add the WiFi password digits to get the position), the circuit 8. Clue cards use the poster-3 colours (black, navy, ochre bar) in a full-width row under the challenge. In the picture puzzle a heart places pieces instead of giving text: 1 and 2, then 3 and 4, then 5 and 6 (`helpPairs`); a board reset keeps them. After the 3 free hearts, the next 3 helps open after 1 min each, then 2 min each.
- Performance (Dec 15): the WebGL waves start on an idle moment after load and fade in; main fills the first screen so the footer never shifts when data arrives; the clock only ticks where a clock shows; html ships with theme-light so there is no dark flash.
