// Developer interface: what a bot receives, what it returns, and how a
// full duel log is exported to and imported from JSON.

import { hashDuelLog } from './01-duel-engine.js';

// The visible state handed to bot.bid(state) on every order. It never
// contains the opponent's hidden bid for the current order.
export const BOT_INTERFACE = {
  receives: [
    ['seed', 'number', 'duel seed; the order sequence derives from it'],
    ['leg', '1 | 2', 'which playing of the sequence (seats swap in leg 2)'],
    ['seat', "'A' | 'B'", 'your seat this leg; Seat A wins equal bids'],
    ['orderIndex', '1..30', 'which delivery order this is'],
    ['ordersLeft', 'number', 'orders remaining in this leg, this one included'],
    ['size', '1..5', 'capacity units this order needs'],
    ['ceiling', '8..28', 'highest bid the customer accepts'],
    ['cost', 'number', 'your cost: 3 points per capacity unit'],
    ['capacityLeft', '0..24', 'your remaining capacity this leg'],
    ['score', 'number', 'your running score this leg'],
    ['history', 'entry[]', 'public results of earlier orders this leg'],
  ],
  returns: 'one integer bid above cost and at most the ceiling, or null to pass',
  example: [
    'export const myBot = {',
    "  id: 'my-bot', name: 'My Bot', version: '1.0',",
    '  bid(state) {',
    '    if (state.capacityLeft < state.size) return null;',
    '    const margin = state.ceiling - state.cost;',
    '    if (margin < 3) return null;              // too thin, pass',
    '    return state.cost + Math.ceil(margin / 2); // keep half the margin',
    '  },',
    '};',
  ].join('\n'),
};

// Serialise a full duel log (seed, bots, both legs, totals, hash) as JSON
// a developer can save, share and re-import for an identical replay.
export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

// Parse and verify an exported duel log. The hash is recomputed from the
// contents, so a tampered or truncated log is refused, not replayed.
export function importDuelLogJson(text) {
  let log;
  try {
    log = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: 'Not valid JSON: ' + error.message };
  }
  if (!log || log.format !== 'botarena-duel/v1') {
    return { ok: false, error: 'Missing format "botarena-duel/v1" (export a duel first, then paste it back).' };
  }
  if (!Array.isArray(log.legs) || log.legs.length !== 2 ||
      log.legs.some((leg) => !Array.isArray(leg.entries) || leg.entries.length !== 30)) {
    return { ok: false, error: 'A duel log needs two legs of 30 orders each.' };
  }
  const recomputed = hashDuelLog(log);
  if (recomputed !== log.hash) {
    return { ok: false, error: 'Hash mismatch: log says ' + log.hash + ', contents hash to ' + recomputed + '.' };
  }
  return { ok: true, log };
}

// Round-robin leaderboard: every pair meets in both seat orders on fixed
// seeds; 3 league points per duel win, 1 per draw, plus average score.
export function runLeaderboard(bots, runDuel, baseSeed) {
  const table = new Map(bots.map((bot) => [bot.id, {
    bot, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreFor: 0, elo: 1500,
  }]));
  const fixtures = [];
  for (let i = 0; i < bots.length; i += 1) {
    for (let j = i + 1; j < bots.length; j += 1) {
      for (const swapped of [false, true]) {
        const home = swapped ? bots[j] : bots[i];
        const away = swapped ? bots[i] : bots[j];
        const seed = baseSeed + i * 100 + j * 10 + (swapped ? 1 : 0);
        const log = runDuel(home, away, seed);
        fixtures.push({ home: home.id, away: away.id, seed, totalHome: log.totalA, totalAway: log.totalB, hash: log.hash });
        const rowHome = table.get(home.id);
        const rowAway = table.get(away.id);
        rowHome.played += 1; rowAway.played += 1;
        rowHome.scoreFor += log.totalA; rowAway.scoreFor += log.totalB;
        if (log.winner === null) {
          rowHome.draws += 1; rowAway.draws += 1;
          rowHome.points += 1; rowAway.points += 1;
        } else if (log.winner === 'A') {
          rowHome.wins += 1; rowAway.losses += 1; rowHome.points += 3;
        } else {
          rowAway.wins += 1; rowHome.losses += 1; rowAway.points += 3;
        }
        // Sequential Elo (start 1500, K=24) over the same 30 fixtures.
        const expectedHome = 1 / (1 + 10 ** ((rowAway.elo - rowHome.elo) / 400));
        const actualHome = log.winner === null ? 0.5 : log.winner === 'A' ? 1 : 0;
        const delta = 24 * (actualHome - expectedHome);
        rowHome.elo += delta; rowAway.elo -= delta;
      }
    }
  }
  const rows = [...table.values()]
    .map((row) => ({ ...row, averageScore: row.scoreFor / row.played, elo: Math.round(row.elo) }))
    .sort((x, y) => y.points - x.points || y.averageScore - x.averageScore);
  return { rows, fixtures };
}

// Version comparison: version X and version Y each face the same three
// opponents on the same seeds. Reports the score difference per opponent
// and every order whose winner or profit changed between the versions.
export function compareBotVersions(before, after, opponents, seeds, runDuel) {
  const matches = [];
  const changedOrders = [];
  let totalBefore = 0;
  let totalAfter = 0;
  opponents.forEach((opponent, oi) => {
    const seed = seeds[oi % seeds.length];
    const logBefore = runDuel(before, opponent, seed);
    const logAfter = runDuel(after, opponent, seed);
    totalBefore += logBefore.totalA;
    totalAfter += logAfter.totalA;
    matches.push({
      opponent, seed,
      beforeScore: logBefore.totalA, opponentBefore: logBefore.totalB,
      afterScore: logAfter.totalA, opponentAfter: logAfter.totalB,
      difference: logAfter.totalA - logBefore.totalA,
      hashBefore: logBefore.hash, hashAfter: logAfter.hash,
    });
    logBefore.legs.forEach((leg, li) => {
      leg.entries.forEach((entry, ei) => {
        const other = logAfter.legs[li].entries[ei];
        const mineBefore = entry.winner === 'A' ? entry.profit : 0;
        const mineAfter = other.winner === 'A' ? other.profit : 0;
        if (entry.winner !== other.winner || mineBefore !== mineAfter || entry.bidA !== other.bidA) {
          changedOrders.push({
            opponent: opponent.name, seed, leg: li + 1, index: entry.index,
            size: entry.size, ceiling: entry.ceiling,
            bidBefore: entry.bidA, bidAfter: other.bidA,
            winnerBefore: entry.winner, winnerAfter: other.winner,
            profitBefore: mineBefore, profitAfter: mineAfter,
          });
        }
      });
    });
  });
  return { before, after, matches, changedOrders, totalBefore, totalAfter, difference: totalAfter - totalBefore };
}
