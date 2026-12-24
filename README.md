# BotArena — Sealed-Bid Delivery Duel

[![make.fun bounty](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/djiwatsakit/makefun-botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/djiwatsakit/makefun-botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A complete browser app where autonomous bot strategies duel over sealed-bid
delivery orders. Watch a duel order by order, replay a loss move by move
from its seed, check the round-robin leaderboard, and compare two versions
of a bot on identical tasks. Static files only, no network, no build step.

## The duel

- Exactly **30 delivery orders**, each needing **1–5 capacity units** with a
  price ceiling of **8–28 points**.
- Each bot starts each leg with **24 capacity units**; its cost is
  **3 points per unit**.
- On every order both bots submit one hidden integer bid, or pass. A bid is
  valid only above cost, at most the ceiling, with enough capacity left.
- The **lowest valid bid wins**; on equal bids **Seat A** wins (fixed seat
  priority, shown on screen). The winner spends the capacity and earns
  **bid − cost**. An order with no valid bid goes to nobody.
- The same 30 orders are played **twice with seats swapped**; the higher
  total wins, equal totals draw.
- **Deterministic:** the same seed and two bots always produce the same
  duel log. The seed and a short hash of the log are shown on the arena and
  replay screens.

## Screens

1. **Arena** — pre-game dashboard (pick bot A, bot B, seed, speed, sound),
   then the live duel: both bids revealed, winner, capacity pips, running
   score, momentum tug-of-war bar, win-streak flame, live win probability,
   bid gauge (cost → ceiling), next-in-queue preview, average profit per
   order, score chart, 60-order timeline;
   play, pause, step forward/back.
2. **Replay** — open any finished duel from its seed and step through every
   order, with a plain-language explanation of why each order was won or
   lost, seed and log hash in large type, and an audit strip confirming the
   hash, 60 orders, seat swap and determinism.
3. **Leaderboard** — medal podium plus round-robin of all six built-in
   bots, each pair in both seat orders: played, wins, draws, losses, league
   points (3 per win, 1 per draw), average score and sequential Elo
   (start 1500, K=24), all 30 fixtures listed.
4. **Compare versions** — Taktik v1.0 vs v2.0 against the same three
   opponents on the same seeds: verdict line, score difference per opponent
   and every order whose bid, winner or profit changed.
5. **Developer** — the bot interface, an example bot, a live bot sandbox
   (paste a `bid(state)` body, duel Taktik on seed 4217 instantly), and
   JSON export / import of a full duel log (import verifies the log hash).

## Built-in bots

All deterministic; randomness is seeded from the visible state.

- **Sprint** — bids low on small orders to win volume.
- **Marge** — bids for margin, passes thin orders.
- **Taktik** — adapts to remaining capacity and orders left (v1.0 and the
  tuned v2.0 used in version comparison).
- **Zufall-fix** — seeded pseudo-random bids; wild, yet replayable.
- **Kalkül** — a profit-per-unit rate card; refuses anything under its rate.
- **Endspurt** — hoards capacity early, underbids everything late.

## Bot interface

A bot is a JavaScript object whose `bid(state)` receives the visible state
and returns one integer bid, or `null` to pass. It never sees the
opponent's hidden bid for the current order.

| Field | Meaning |
|---|---|
| `seed`, `leg`, `seat` | duel seed, leg 1/2, your seat (`'A'` wins ties) |
| `orderIndex`, `ordersLeft` | which order, and how many remain this leg |
| `size`, `ceiling`, `cost` | capacity needed, max bid, your cost (3/unit) |
| `capacityLeft`, `score` | your remaining capacity and running score |
| `history` | public results of earlier orders this leg |

```js
export const myBot = {
  id: 'my-bot', name: 'My Bot', version: '1.0',
  bid(state) {
    if (state.capacityLeft < state.size) return null;
    const margin = state.ceiling - state.cost;
    if (margin < 3) return null;               // too thin, pass
    return state.cost + Math.ceil(margin / 2); // keep half the margin
  },
};
```

**Add a bot:** put the object in `game/src/02-builtin-bots.js`, add it to
`builtinBots()`, and it appears in the dashboard, leaderboard and replays.
Keep it deterministic — derive randomness from `state.seed`, never
`Math.random()`.

## Running

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome. Screenshot scenes are staged deterministically with
`?shot=arena|replay|leaderboard|compare`. Keys: Space play/pause,
←/→ step, `d` back to the dashboard.

## Layout

- `game/src/01-duel-engine.js` — seeded orders, bid validation, both legs,
  seat swap, log hash, why-an-order-was-won explanations
- `game/src/02-builtin-bots.js` — the six reference bots plus Taktik v2
- `game/src/03-bot-interface-export-import.js` — bot interface, JSON
  export/import with hash check, leaderboard and version comparison
- `game/src/04-arena-replay-ui.js` — dashboard, live duel, replay screens
- `game/src/05-leaderboard-compare-developer-ui.js` — the other three screens
- `game/src/06-main.js` — routing, playback, sound, screenshot scenes
- `main.ts` — hands the app in: copies `game/` + `screenshots/` to the
  output and writes `dossier.json` via the vendored kit library
  (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally)

MIT licensed; see `LICENSE`.
