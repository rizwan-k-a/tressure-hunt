# The Sentence Hunt

A team treasure-hunt game. Teams complete 13 challenges; each one unlocks a word chit. Together the words form the hidden sentence:

> **"Sometimes I'll start a sentence and I don't even know where it's going."**

Full coordinator guide (A4, 1 cm margins): [Word](Sentence_Hunt_Game_Plan.docx) · [PDF](Sentence_Hunt_Game_Plan.pdf)

## In short

- **What is it?** A team race to find a hidden sentence, one word at a time.
- **How do we get words?** 13 challenges: 3 mini-games and 10 quiz questions (Technical, English, Aptitude, Logical, AI). Each one you finish gives you one word chit.
- **What are hearts?** Each team gets 3 hearts. A heart buys one clue, but only at Challenges 3, 6, 9 and 12. Pick any 3 of those 4.
- **Does a clue give the answer?** No. It only points you in the right direction.
- **Wrong answer?** Wait 30 seconds and try again. No skipping.
- **How do we win?** Arrange all 13 words and submit the sentence. First correct team wins. A wrong sentence means a bottle flip before resubmitting, unless you spend a leftover heart to skip it.

## Design kit

Reuse `app/design/palette.css` for the shared colours and Helvetica-style type, and `app/design/geometry.js` and `geometry.css` for the original geometric scenes, colour bars and poster frames. The earlier SVG illustrations remain in `public/art/`.

## Challenge map

| Challenge | Type | Word | Heart checkpoint |
|---|---|---|---|
| 1 | Mini-game | Sometimes | |
| 2 | Question (RQ1) | I'll | |
| 3 | Question (RQ2) | start | ♥ 1 |
| 4 | Question (RQ3) | a | |
| 5 | Question (RQ4) | sentence | |
| 6 | Question (RQ5) | and | ♥ 2 |
| 7 | Mini-game | I | |
| 8 | Question (RQ6) | don't | |
| 9 | Question (RQ7) | even | ♥ 3 |
| 10 | Question (RQ8) | know | |
| 11 | Question (RQ9) | where | |
| 12 | Question (RQ10) | it's | ♥ 4 |
| 13 | Mini-game | going. | |

## Heart rules

1. Every team starts with 3 hearts. Hearts cannot be recovered or transferred.
2. Hearts can be used only at Challenges 3, 6, 9 and 12, at most one per checkpoint.
3. Spending a heart gives a coordinator clue. If the team then gives two more wrong answers, a final answer-direction clue follows at no extra cost.
4. A heart never gives the word, its position, or skips a mini-game. Only a correct answer unlocks a chit.
5. Leftover heart: if the final sentence is wrong, a team may spend one heart instead of doing the bottle flip.
6. With no hearts left, no more clues; the team must do the bottle flip after a wrong sentence.

## Mini-games (mandatory, no hearts)

| Challenge | Mini-game | Rule |
|---|---|---|
| 1 | Cup Pyramid | Build a 10-cup pyramid in 60 seconds |
| 7 | Silent Line-up | Line up by birthday without speaking |
| 13 | Paper Ball Toss | Land 3 paper balls in a bin from 2 m |

## Winning

1. First correct final sentence wins.
2. Tie: more unused hearts wins.
3. Still tied: fewer wrong answers wins.

Question Sets A and B each cover technical knowledge, office-themed English, aptitude, logic, and AI. The coordinator guide contains the original questions, answers, and clues; the web app's current answer key is generated below.

## Scranton Edition web app

The Sentence Hunt is a 13-challenge, laptop-based team race. Teams open the sliding vault, solve ten case files, clear a fictional network checkpoint, build a logic circuit, and use the recovered words to reconstruct the sentence. The first correct finish earns the Golden Ticket.

| Route | Purpose |
| --- | --- |
| `/` | Team badge login, progress, challenges, word locker, and endgame |
| `/admin` | Event start, midpoint approvals, final PINs, bottle-flip overrides, and team activity |
| `/leaderboard` | Projector-friendly standings; refreshes every three seconds |

### Run locally

Use Node.js 22.13+ (prefer Node 24 LTS). Copy `.env.example` to `.env.local`, replace every placeholder, and set a unique password for each team. For the session secret, use at least 32 random characters (`openssl rand -hex 32`). Keep these variables server-only and distribute each badge and password privately. Team numbers, not badge suffixes, determine the odd/A and even/B assignment.

```bash
npm ci
npm test
npm run dev
```

Open `http://localhost:3000/admin`, sign in with `HUNT_ADMIN_PASSWORD`, then start the event. Without Supabase variables, the server persists progress in SQLite. Use a new `HUNT_EVENT` for each rehearsal or competition. Don’t edit a live roster in place: the database’s roster is captured on first load, and credentials come from the server configuration.

### Deploy to Vercel

1. In your Supabase project, open **SQL Editor → New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and run it. The game uses the Supabase Data API, so keep it enabled with the `public` schema exposed.
2. In Vercel, use the `the-golden-ticket` project with the Next.js preset and Node 24. Under **Settings → Environment Variables**, set the variables below for **Production**, then redeploy `main`. For previews, use separate credentials and an event key, and restrict access.
3. Use the project's assigned production domain (not a deployment-specific preview URL) for the team portal and bookmark `/admin` and `/leaderboard`. Use the Vercel firewall to rate-limit game endpoints for Internet-facing events, allowing enough room for polling and team play on a shared venue IP. If configuring `HUNT_ORIGIN`, enter the exact URL origin, without a trailing slash.

| Variable | Production value |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL (`https://<project-ref>.supabase.co`), not a Postgres connection string. |
| `SUPABASE_SECRET_KEY` | Server-only `sb_secret_...` key from Supabase **Project Settings → API Keys**. A legacy `SUPABASE_SERVICE_ROLE_KEY` also works if `SUPABASE_SECRET_KEY` is unset. Do not use the publishable key, anon key, or database password. |
| `HUNT_EVENT` | A new event name, such as `scranton-2026`. |
| `HUNT_TEAMS` | The JSON roster shown in [`.env.example`](.env.example), with unique team passwords. Paste the array without the outer shell quotes. |
| `HUNT_ADMIN_PASSWORD` | A unique password of at least 12 characters. |
| `HUNT_SESSION_SECRET` | At least 32 random characters, for example from `openssl rand -hex 32`. |

If the Supabase integration already synced the URL and secret key to Vercel, leave them in place and set the `HUNT_*` variables. Keep credentials server-only: never add a `NEXT_PUBLIC_` prefix to a secret or commit its value.

**Fix `STATIC_BUILD_NO_OUT_DIR`:** In the `the-golden-ticket` project's **Settings → Build and Deployment**, set **Framework Preset** to **Next.js**, not **Other**. Disable the **Build Command**, **Output Directory**, and **Install Command** overrides, then save and redeploy. Leave Output Directory at its default; do not enter `public` or `.next`. The root [`vercel.json`](vercel.json) explicitly selects `nextjs` without overriding the output directory. There is no custom `next.config.*`; retain the default Next.js output and do not add `output: 'export'`, because `/api/game` requires a server runtime.

Next.js validates answers, sliding moves, circuit placements, and PINs server-side. The database commits state changes and their unique, timestamped journal entries in one transaction. Login uses server-configured event credentials and signed, HTTP-only cookies; it does not require provisioning Supabase Auth users. Standings and coordinator approvals use polling instead of a separate realtime service.

**Before sharing the production URL:** Confirm the existing Vercel project is linked to this repository and its production branch is `main`. Deploy or redeploy after setting the production variables. Verify `/`, `/admin`, and `/leaderboard`, and check that `/api/game` returns `200` with the event standings. Use a separate rehearsal event for a full playthrough so practice submissions don't affect the live event. Never include a service role key or team passwords in a commit.

**If the site says “Game storage is unavailable”:** A successful build does not verify the database. Open `/api/game` on the production domain, then inspect the request in Vercel's **Runtime Logs**. A configuration error points to missing or invalid variables; a Supabase `401` or `403` points to the key or its privileges; a `404` from `hunt_load` usually means the schema was not applied in the project used by `SUPABASE_URL`.

### Local-network contingency

This is a LAN server, not browser-only offline play. Build beforehand, connect the coordinator’s computer and the teams to the same trusted Wi-Fi, disable wireless client isolation, and allow inbound TCP port 3000 on the host. A browser can use the local app without Internet once the build is ready.

1. Use the same `HUNT_EVENT`, team roster, credentials, and session secret in cloud and local configurations. Prepare a dedicated backup SQLite path. While online, load the event once in the cloud and refresh the local checkpoint from a shell with the Supabase variables:

   ```bash
   node --env-file=.env.recovery scripts/recovery.mjs checkpoint
   ```

   `.env.recovery` must include `HUNT_SQLITE_PATH`, `HUNT_EVENT`, and the two Supabase variables. Keep checkpoints and the SQLite files private: they contain event state and pending PINs.
2. If the connection fails, stop cloud play, tell everyone the local server is authoritative, and switch everyone together. The local server opens the most recent checkpoint; work after that checkpoint may need to be replayed. Keep the coordinator’s clock synchronized and leave the cloud endpoint unused until reconciliation. Start the already-built app with the same SQLite path, **without** Supabase variables:

   ```bash
   npm run build
   npm run start -- -H 0.0.0.0 -p 3000
   ```

   Tell teams to open `http://<coordinator-lan-ip>:3000` and sign in again. Run the build before the event; only the second command is needed to switch. Use HTTPS with a trusted certificate on an untrusted network.
3. Stop LAN writes before returning to the cloud. Run `node --env-file=.env.recovery scripts/recovery.mjs restore`. The restore checks the original cloud version, imports the local journal and snapshot atomically, is safe to retry, and preserves the recorded finish timestamps. If the cloud has divergent writes, restore refuses to overwrite either copy. Keep the local event authoritative and review both histories before making any manual changes.

### Coordinator validation

Run `npm run answer-key` privately for the 20 scored questions, solution numbers, reduction sequences, both passage mappings, hints, and the final circuit solution. This is generated from the same server-side bank used in play. The latest correction brief takes precedence over earlier drafts: there is no scored warm-up; the two sets use the restored challenge slots; teams submit the positive number, and the server computes the digital root (1–9). The ten-token reference list is rearranged per case and set so an identical passage word and reward can sit at different numeric indices. The optional draft question bank is not used.

The executable checks in `test/game.test.mjs` independently solve the four matching mysteries, verify the numerical answers and mappings for both sets, try every allowed circuit placement against the target, and simulate both teams through the finish. The office deductions are:

| Case | Unique arrangement | How it follows |
| --- | --- | --- |
| A5 | Finance/Beta → Marketing/Alpha → IT/Delta → HR/Gamma | Place HR last; Finance must precede the Marketing–IT block. Beta and Alpha are used first, and Delta immediately precedes Gamma. |
| A10 | Ren/Blue → Jules/Red → Lee/Silver → Mo/Green | Ren precedes the Jules–Lee block and Mo goes last. The Red–Silver block cannot be first (Blue would touch Silver) or last (Green follows Silver). |
| B6 | Mugs/Ash → Paper/Birch → Toner/Elm → Badges/Cedar | Badges go last; mugs precede the paper–toner pair. Elm goes before Cedar in the two remaining slots. |
| B8 | Research→Finance, Finance→Research, Marketing→Operations, Operations→Marketing | Marketing can only go into Operations. That rules out Operations as Research’s swap partner; Marketing is unavailable too. Finance must swap with Research. |

Difficulty is balanced at the set level, not question by question: A pairs two multi-step rates questions with a two-neuron calculation; B pairs a two-draw mixture and profit/loss with classification and reward calculations. Each set has two matching/elimination stories, two base/unit conversions, and two language questions. This is an editorial comparison, not timed playtest data. The automated recovery test uses embedded PostgreSQL and SQLite to check checkpoint import, retry, and divergence handling; it does not replace a real venue drill. Before opening the event, rehearse both sets with separate teams, time the cases, verify the venue’s network and projector, and run a cloud-to-LAN drill against a rehearsal Supabase event. Browser visibility is advisory and does not automatically penalize teams; wrong final sentences require a coordinator-verified bottle flip or one heart, never a timer.
