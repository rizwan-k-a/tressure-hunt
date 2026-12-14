# Round 1 Rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch the game to Round 1 rules: 16 fixed Office-name logins with desk claims, coordinator password only after challenge 12, per-team clocks from login to the 13th word, and a leaderboard that ranks by progress then clock time.

**Architecture:** All rules stay in the pure `play()` state machine in `lib/game.mjs`; the roster moves into code (`lib/roster.mjs`). Login becomes a journaled game command (`clock-in`) so desk claims are stored in the same versioned state as everything else. The session cookie's random nonce is the claim token. The coordinator password check is injected into `play()` as a verifier so the game module stays free of secrets.

**Tech Stack:** Next.js 16, plain JS, `node --test`.

**Spec:** `docs/CONTEXT.md` section 7.

## Global Constraints

- No `npm install`; no new dependencies; no schema change (state is one JSON document).
- Roster ids, in order (number = position, 1-based): `MICHAEL, DWIGHT, JIM, PAM, ANDY, ANGELA, KEVIN, OSCAR, STANLEY, PHYLLIS, RYAN, KELLY, CREED, MEREDITH, TOBY, DARRYL`.
- Coordinator wrong-password wait: 5000 ms; not added to `totalWrong`.
- The coordinator password and answers never reach the browser or the event journal.
- Default `HUNT_EVENT`: `scranton-2026-round-1`.

## Review Focus

1. Two laptops clock in as the same name at the same moment: optimistic concurrency must leave exactly one claim (test: second `clock-in` with a different claim is rejected).
2. A laptop whose desk was released keeps an old cookie: every later command and `GET` must treat it as signed out (test in route-level helper `teamFor`).
3. A team signs out and back in: the clock must not restart (test).
4. Wrong coordinator password spam: 429 during the 5 s window, no hearts or wrong-count change (test).
5. Leaderboard before anyone logs in: empty list, no crash (test).

---

### Task 1: Roster, clock-in and desk claims
**Files:** create `lib/roster.mjs`; modify `lib/game.mjs`, `lib/storage.mjs`, `app/api/game/route.js`; tests in `test/game.test.mjs`, `test/storage.test.mjs`.
**Interfaces:** `roster: {id, name, number}[]`; `createGame(accounts = roster, now)`; team gains `claimedBy: string|null`, `startedAt: number|null`, `cluesDoneAt: number|null`. `play(game, actor, {action:'clock-in', value: claim})` → claims or rejects 409 `This desk is taken. Ask the coordinator.`; `{action:'release'}` by the team (sign-out) or admin with `teamId`. `sessionFor(actor, claim?)`; `readSession(token) → {actor, claim} | null`; `configuration()` no longer reads `HUNT_TEAMS`.
- [ ] Tests: unknown name rejected; claim, conflicting claim, release, re-claim; clock starts once.
- [ ] Implement; run `node --test test/game.test.mjs test/storage.test.mjs`.

### Task 2: Challenge 7 and 12 gates
**Interfaces:** `play(game, actor, command, now, { verifyCoordinator: (password) => boolean })`; stage 12 success sets `approval = 'coordinator'`; `{action:'coordinator', value}`.
- [ ] Tests: 7 → 8 with no approval; wrong password 400 then 429 for 5 s, `totalWrong` unchanged; right password → stage 13.
- [ ] Implement; remove `start`, `approve`, `pin`, `midpoint` paths.

### Task 3: Clock and leaderboard
**Interfaces:** `rankings(game, now) → {id, name, progress, completed, elapsed, running, hearts, totalWrong, finishedAt, claimed}[]`, only teams with `startedAt`; `publicGame` adds `desks: {id, name, claimed}[]` for the login screen.
- [ ] Tests: clock frozen at challenge 13; ordering progress > elapsed > hearts > wrong; empty board.
- [ ] Implement.

### Task 4: UI
**Files:** `app/hunt.js`, `app/style.css`, `app/layout.js`, README, `.env.example`.
- [ ] Desk picker login (16 names, taken desks disabled), coordinator-password form after 12, team `REC` clock frozen at 13, leaderboard with clock column, admin "Release desk", Round 1 labels.
- [ ] `node --test test/design.test.mjs test/game.test.mjs test/storage.test.mjs`; push; check the Vercel preview build.
