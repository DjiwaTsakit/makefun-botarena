// BotArena duel engine: sealed-bid delivery orders, fully deterministic.
// Rules: 30 orders (size 1-5, ceiling 8-28), 24 capacity each, cost 3/unit,
// integer bid above cost and at most the ceiling, lowest valid bid wins,
// Seat A wins ties (fixed seat priority), winner earns bid minus cost and
// spends the capacity. The same 30 orders are played twice, seats swapped,
// capacity reset each leg. Higher total wins; equal totals draw.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const SEAT_PRIORITY = 'A'; // fixed: Seat A wins equal bids
export const DUEL_STEPS = ORDERS_PER_DUEL * 2; // both legs, for stepping UIs

// Small fast seeded PRNG (mulberry32): same seed, same stream, everywhere.
export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The 30 delivery orders for a seed. Ceilings scale loosely with size so a
// large order can still be unprofitable (ceiling at or below cost) and go
// to nobody, exactly as the brief allows.
export function generateOrders(seed) {
  const random = seededRandom(seed * 2654435761);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i += 1) {
    const size = 1 + Math.floor(random() * 5);
    const ceiling = Math.max(8, Math.min(28, Math.round(size * (3.4 + random() * 3.4) + random() * 4)));
    orders.push({ index: i + 1, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

// A bid is valid only as an integer above cost, at most the ceiling, with
// enough capacity left. Anything else (null, pass, junk) is no bid.
export function validateBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined || bid === 'pass') return { valid: false, reason: 'passed' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not a whole number' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity' };
  if (bid <= order.cost) return { valid: false, reason: 'at or below cost ' + order.cost };
  if (bid > order.ceiling) return { valid: false, reason: 'above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid' };
}

// Why an order ended the way it did, in one plain sentence for the replay.
export function explainOrder(entry, nameA, nameB) {
  const a = entry.bidA;
  const b = entry.bidB;
  if (entry.winner === null) {
    return 'Nobody takes order #' + entry.index + ': ' +
      nameA + ' ' + describeBid(a, entry) + ', ' + nameB + ' ' + describeBid(b, entry) + '.';
  }
  const winnerName = entry.winner === 'A' ? nameA : nameB;
  const loserName = entry.winner === 'A' ? nameB : nameA;
  const winBid = entry.winner === 'A' ? a : b;
  const loseBid = entry.winner === 'A' ? b : a;
  if (entry.tie) {
    return 'Equal bids at ' + winBid + ' — fixed seat priority gives order #' + entry.index +
      ' to Seat A (' + winnerName + '), who earns ' + entry.profit + ' (bid ' + winBid +
      ' minus cost ' + entry.cost + ') and spends ' + entry.size + ' capacity.';
  }
  if (!entry.validA || !entry.validB) {
    return winnerName + ' takes order #' + entry.index + ' unopposed at ' + winBid +
      ' (' + loserName + ' ' + describeBid(loseBid, entry) + '), earns ' + entry.profit +
      ' and spends ' + entry.size + ' capacity.';
  }
  return winnerName + ' underbids ' + loserName + ' ' + winBid + ' to ' + loseBid +
    ' and takes order #' + entry.index + ', earns ' + entry.profit +
    ' (bid minus cost ' + entry.cost + ') and spends ' + entry.size + ' capacity.';
}

function describeBid(bid, entry) {
  if (bid === null || bid === undefined) return 'passed';
  const seat = bid === entry.bidA ? 'A' : 'B';
  const ok = seat === 'A' ? entry.validA : entry.validB;
  return ok ? 'bid ' + bid : 'bid ' + bid + ' (invalid)';
}

// One leg: both bots bid blind on every order from visible state only.
// A bot sees the order, its own capacity/score, orders left and the public
// history of this leg — never the opponent's hidden bid for this order.
export function playLeg(botA, botB, orders, legNumber, seed) {
  let capacityA = START_CAPACITY;
  let capacityB = START_CAPACITY;
  let scoreA = 0;
  let scoreB = 0;
  const history = [];
  const entries = orders.map((order, i) => {
    const visible = (seat, capacity, score) => ({
      seed,
      leg: legNumber,
      seat,
      orderIndex: order.index,
      ordersLeft: ORDERS_PER_DUEL - i,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      capacityLeft: capacity,
      score,
      history: history.slice(),
    });
    const bidA = botA.bid(visible('A', capacityA, scoreA));
    const bidB = botB.bid(visible('B', capacityB, scoreB));
    const checkA = validateBid(bidA, order, capacityA);
    const checkB = validateBid(bidB, order, capacityB);
    let winner = null;
    let tie = false;
    if (checkA.valid && checkB.valid) {
      if (bidA === bidB) { winner = SEAT_PRIORITY; tie = true; }
      else winner = bidA < bidB ? 'A' : 'B';
    } else if (checkA.valid) winner = 'A';
    else if (checkB.valid) winner = 'B';
    let profit = 0;
    if (winner === 'A') { profit = bidA - order.cost; capacityA -= order.size; scoreA += profit; }
    if (winner === 'B') { profit = bidB - order.cost; capacityB -= order.size; scoreB += profit; }
    const entry = {
      leg: legNumber,
      index: order.index,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      bidA: bidA === undefined ? null : bidA,
      bidB: bidB === undefined ? null : bidB,
      validA: checkA.valid,
      validB: checkB.valid,
      reasonA: checkA.reason,
      reasonB: checkB.reason,
      winner,
      tie,
      profit,
      capacityA,
      capacityB,
      scoreA,
      scoreB,
    };
    history.push(entry);
    return entry;
  });
  return { leg: legNumber, entries, scoreA, scoreB, capacityA, capacityB };
}

// A full duel: leg 1 as seated, leg 2 with seats swapped on the identical
// order sequence. Totals follow the bots, not the seats.
export function runDuel(botA, botB, seed) {
  const orders = generateOrders(seed);
  const leg1 = playLeg(botA, botB, orders, 1, seed);
  const leg2raw = playLeg(botB, botA, orders, 2, seed);
  // Re-label leg 2 so A always means botA in the log, seats noted per entry.
  const leg2entries = leg2raw.entries.map((e) => ({
    ...e,
    bidA: e.bidB, bidB: e.bidA,
    validA: e.validB, validB: e.validA,
    reasonA: e.reasonB, reasonB: e.reasonA,
    winner: e.winner === null ? null : (e.winner === 'A' ? 'B' : 'A'),
    capacityA: e.capacityB, capacityB: e.capacityA,
    scoreA: e.scoreB, scoreB: e.scoreA,
    seatOfA: 'B',
  }));
  const leg1entries = leg1.entries.map((e) => ({ ...e, seatOfA: 'A' }));
  const totalA = leg1.scoreA + leg2raw.scoreB;
  const totalB = leg1.scoreB + leg2raw.scoreA;
  const log = {
    format: 'botarena-duel/v1',
    seed,
    botA: botA.id,
    botB: botB.id,
    seatPriority: SEAT_PRIORITY,
    orders,
    legs: [
      { leg: 1, seatA: botA.id, seatB: botB.id, entries: leg1entries },
      { leg: 2, seatA: botB.id, seatB: botA.id, entries: leg2entries },
    ],
    totalA,
    totalB,
    winner: totalA === totalB ? null : (totalA > totalB ? 'A' : 'B'),
  };
  log.hash = hashDuelLog(log);
  return log;
}

// Short stable hash of the whole duel log (FNV-1a over its canonical JSON),
// shown on the arena and replay screens so a replay can be verified at a
// glance: same seed and bots, same hash, every time.
export function hashDuelLog(log) {
  const canonical = JSON.stringify({
    seed: log.seed, botA: log.botA, botB: log.botB,
    legs: log.legs.map((leg) => leg.entries.map((e) => [
      e.index, e.size, e.ceiling, e.bidA, e.bidB, e.winner, e.profit,
      e.capacityA, e.capacityB, e.scoreA, e.scoreB,
    ])),
    totalA: log.totalA, totalB: log.totalB,
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

// Flat list of all 60 order entries (leg 1 then leg 2) for stepping UIs.
export function allEntries(log) {
  return log.legs.flatMap((leg) => leg.entries);
}
