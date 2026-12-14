# Prompt for GitHub Copilot: The Sentence Hunt, Round 1

Paste everything below the line into GitHub Copilot (agent mode) on the `rizwan-k-a/tressure-hunt` repo.

---

You are working on **The Sentence Hunt**, a Next.js 16 (App Router, React 19, plain JavaScript, plain CSS, no TypeScript, no Tailwind) team treasure-hunt game deployed on Vercel with Supabase storage. Before writing code, read these files in full:

- `docs/CONTEXT.md`: what the app is, the stack, history, and every known problem.
- `DESIGN.md`: the Swiss-80s Office Sitcom design system. All UI must follow it.
- `README.md`: game rules, routes, deploy steps.
- `lib/game.mjs` (rules and state machine), `lib/storage.mjs` (auth, sessions, Supabase/SQLite), `app/api/game/route.js` (API), `app/hunt.js` (all UI).

## Hard rules

1. Do not run `npm install` or add dependencies. `next/font/google` is already in use and needs nothing new.
2. Do not search or read outside this repository.
3. Colours only through the tokens in `app/design/palette.css`. `node --test test/design.test.mjs` must keep passing: no raw hex outside the palette, `border-radius` ≤ 2px (50% only for circles), no blurred shadows, no gradients.
4. Keep all answer checking server-side. Never send answers, the final sentence, or the coordinator password to the browser.
5. Keep `node --test test/game.test.mjs test/storage.test.mjs test/design.test.mjs` passing, and update tests for every rule you change.
6. Never commit secrets. Never prefix a secret with `NEXT_PUBLIC_`.
7. Work on a branch and open a pull request. Don't push to `main`.

## What to build: Round 1 rules

### A. Login: 16 fixed Office usernames, no passwords
- Replace badge + password login with a picker of **16 fixed usernames**, one per team: `MICHAEL, DWIGHT, JIM, PAM, ANDY, ANGELA, KEVIN, OSCAR, STANLEY, PHYLLIS, RYAN, KELLY, CREED, MEREDITH, TOBY, DARRYL`.
- No sign-up and no password for teams. Selecting a name and pressing "Clock in" signs the team in.
- The roster is fixed in code (e.g. `lib/roster.mjs`), not in `HUNT_TEAMS`. Keep `number` 1–16 per name so the odd/even Set A/Set B split still works (odd = Set A, even = Set B).
- **Claim lock:** the first device to clock in as a name claims it for this event. Another device choosing a claimed name gets "This desk is taken. Ask the coordinator." The coordinator can release a claim from `/admin`. This replaces password protection; without it any team could sign in as another.
- `HUNT_ADMIN_PASSWORD` and `HUNT_SESSION_SECRET` stay. `HUNT_TEAMS` is no longer needed; remove it from validation, `.env.example` and the README.
- Coordinator login at `/admin` keeps its password.

### B. Coordinator password only at challenge 12
- Remove the network-checkpoint (challenge 7) coordinator approval: clearing challenge 7 goes straight to challenge 8.
- Remove the remote "Approve final / generate PIN" flow and the team PIN entry.
- When a team clears challenge 12, the team's screen shows **"Coordinator check: enter the coordinator password to unlock the final circuit."** The coordinator types `HUNT_ADMIN_PASSWORD` on the team's laptop. The server checks it with the existing constant-time comparison, then moves the team to challenge 13.
- Wrong password: reject, log the attempt, 5-second wait before the next try. Don't count it as a team wrong answer.

### C. Per-team timer and leaderboard start at login
- Remove the global "Start the hunt" gate. A team's clock starts the first time it clocks in (`team.startedAt`, set once, never reset by later logins or a released claim).
- The clock **stops when the team has collected all 13 words**, i.e. when it clears challenge 13 (`team.cluesDoneAt`). The final-sentence step happens after the clock stops. (If you'd rather stop it on the correct final sentence, that is the existing `finishedAt`. Ask Rizu before choosing.)
- Elapsed time = `(cluesDoneAt ?? now) - startedAt`. Show it in the header `REC ●` timecode in IBM Plex Mono `HH:MM:SS`, frozen once stopped.
- A team appears on `/leaderboard` from its first login. Rank: most challenges cleared, then shortest elapsed time, then more unused hearts, then fewer wrong answers. Show elapsed time per team.
- Label everything **Round 1**: page title, login eyebrow ("ROUND 1 / SCRANTON EDITION"), leaderboard heading, and set the default `HUNT_EVENT` to `scranton-2026-round-1`.

### D. State shape and storage
- State is one JSON document per event in `hunt_state` (see `supabase/schema.sql`), versioned with optimistic concurrency through `hunt_commit`. Add new fields (`claimedBy`, `startedAt` per team, `cluesDoneAt`) to that JSON. No schema change is needed.
- The claim token is a random id stored in the signed session cookie and in `team.claimedBy`.
- Existing events with the old shape don't need migrating. Round 1 starts with a new `HUNT_EVENT`.

## Tests to add or update (in `test/game.test.mjs`)
- Login as each of the 16 names works without a password. An unknown name is rejected.
- A second device can't claim a claimed name. After an admin release it can.
- The clock starts at first login and isn't reset by a second login.
- Challenge 7 → 8 needs no approval.
- After challenge 12, the wrong coordinator password is rejected with a 5 s wait. The right one moves the team to 13.
- The clock stops at challenge 13 and stays frozen through the sentence step.
- Leaderboard order: progress, then elapsed time, then hearts, then wrong answers.
- The full two-team simulation still reaches the finish.

## Production blockers to note in the PR (Rizu does these in the dashboards)
- Apply `supabase/schema.sql` in the Supabase project linked to Vercel. The preview currently fails with `hunt_load 404`.
- Set `HUNT_ADMIN_PASSWORD`, `HUNT_SESSION_SECRET` and `HUNT_EVENT` in Vercel, then redeploy `main`.
- Turn off Vercel deployment protection for production, or add a custom domain, so teams can open the site.

## Done means
- All tests pass.
- The Vercel preview builds.
- `/`, `/leaderboard` and `/admin` follow `DESIGN.md` at 1280px and 390px widths.
- The PR description lists what changed and any open questions.
