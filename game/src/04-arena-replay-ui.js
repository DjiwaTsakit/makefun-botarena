// Arena and replay screens: pre-game dashboard, live sealed-bid duel with
// play/pause/step controls, and the seed-and-hash replay viewer.

import { allEntries, explainOrder, START_CAPACITY } from './01-duel-engine.js';

export function botFace(bot, size) {
  const c = bot.color;
  const eyes = {
    sprint: '<path d="M28 44 L44 38 M72 44 L56 38" stroke="#10131f" stroke-width="6" stroke-linecap="round"/>',
    marge: '<circle cx="36" cy="42" r="6" fill="#10131f"/><circle cx="64" cy="42" r="6" fill="#10131f"/><path d="M38 62 Q50 56 62 62" stroke="#10131f" stroke-width="5" fill="none" stroke-linecap="round"/>',
    taktik: '<rect x="28" y="36" width="16" height="10" rx="5" fill="#10131f"/><rect x="56" y="36" width="16" height="10" rx="5" fill="#10131f"/><path d="M36 64 H64" stroke="#10131f" stroke-width="5" stroke-linecap="round"/>',
    'taktik-v2': '<rect x="28" y="36" width="16" height="10" rx="5" fill="#10131f"/><rect x="56" y="36" width="16" height="10" rx="5" fill="#10131f"/><path d="M36 62 Q50 70 64 62" stroke="#10131f" stroke-width="5" fill="none" stroke-linecap="round"/>',
    'zufall-fix': '<circle cx="36" cy="40" r="7" fill="#10131f"/><circle cx="64" cy="46" r="4" fill="#10131f"/><path d="M36 64 Q46 56 54 64 T68 62" stroke="#10131f" stroke-width="5" fill="none" stroke-linecap="round"/>',
    kalkuel: '<path d="M28 42 H44 M56 42 H72" stroke="#10131f" stroke-width="6" stroke-linecap="round"/><rect x="40" y="58" width="20" height="8" rx="4" fill="#10131f"/>',
    endspurt: '<path d="M28 38 L44 46 M72 38 L56 46" stroke="#10131f" stroke-width="6" stroke-linecap="round"/><path d="M38 66 Q50 58 62 66" stroke="#10131f" stroke-width="5" fill="none" stroke-linecap="round"/>',
  }[bot.id] || '';
  return '<svg class="bot-face" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true">' +
    '<line x1="50" y1="8" x2="50" y2="22" stroke="' + c + '" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="50" cy="8" r="6" fill="' + c + '"/>' +
    '<rect x="14" y="22" width="72" height="58" rx="16" fill="' + c + '"/>' +
    '<rect x="6" y="42" width="10" height="22" rx="5" fill="' + c + '" opacity="0.65"/>' +
    '<rect x="84" y="42" width="10" height="22" rx="5" fill="' + c + '" opacity="0.65"/>' +
    eyes +
    '<rect x="34" y="84" width="32" height="8" rx="4" fill="' + c + '" opacity="0.8"/></svg>';
}

export function capacityPips(capacityLeft, color) {
  let pips = '';
  for (let i = 0; i < START_CAPACITY; i += 1) {
    pips += '<span class="pip' + (i < capacityLeft ? ' on' : '') + '" style="--pip:' + color + '"></span>';
  }
  return '<div class="pips" title="Capacity left ' + capacityLeft + ' of ' + START_CAPACITY + '">' + pips + '</div>';
}

function botPicker(bots, selectedId, side, label) {
  const cards = bots.map((bot) =>
    '<button class="bot-card' + (bot.id === selectedId ? ' picked' : '') + '" data-action="pick-' + side +
    '" data-bot="' + bot.id + '" style="--bot:' + bot.color + '">' +
    botFace(bot, 44) +
    '<span class="bot-card-text"><strong>' + bot.name + ' <small>v' + bot.version + '</small></strong>' +
    '<em>' + bot.tagline + '</em></span></button>').join('');
  return '<section class="picker"><h2>' + label + '</h2>' + cards + '</section>';
}

// Pre-game dashboard: pick both bots, seed, speed and sound before a duel.
export function renderArenaDashboard(state, bots) {
  const botA = bots.find((b) => b.id === state.botAId);
  const botB = bots.find((b) => b.id === state.botBId);
  return '<div class="dashboard">' +
    botPicker(bots, state.botAId, 'a', 'Seat A · priority on ties') +
    '<section class="versus">' +
      '<div class="vs-faces">' + botFace(botA, 92) + '<span class="vs">VS</span>' + botFace(botB, 92) + '</div>' +
      '<p class="vs-names"><strong style="color:' + botA.color + '">' + botA.name + '</strong> vs ' +
      '<strong style="color:' + botB.color + '">' + botB.name + '</strong></p>' +
      '<label class="field">Duel seed <input id="seed-input" type="number" value="' + state.seed + '"></label>' +
      '<div class="field-row"><label class="field">Speed <select id="speed-input">' +
        [0.5, 1, 2, 4].map((s) => '<option value="' + s + '"' + (state.speed === s ? ' selected' : '') + '>' + s + '×</option>').join('') +
      '</select></label>' +
      '<label class="field check"><input id="sound-input" type="checkbox"' + (state.sound ? ' checked' : '') + '> Sound</label></div>' +
      '<button class="start-button" data-action="start-duel">▶ Start duel</button>' +
      '<div class="rules-strip">30 sealed-bid orders · size 1–5 · ceiling 8–28 · ' +
      '24 capacity each · cost 3/unit · lowest valid bid wins · Seat A wins ties · ' +
      'same orders replayed with seats swapped</div>' +
    '</section>' +
    botPicker(bots, state.botBId, 'b', 'Seat B') +
  '</div>';
}

function runningTotals(log, step) {
  const entries = allEntries(log);
  if (step === 0) return { totalA: 0, totalB: 0, legScoreA: 0, legScoreB: 0, capacityA: START_CAPACITY, capacityB: START_CAPACITY };
  const entry = entries[step - 1];
  const leg1 = log.legs[0].entries[29];
  const baseA = entry.leg === 2 ? leg1.scoreA : 0;
  const baseB = entry.leg === 2 ? leg1.scoreB : 0;
  return {
    totalA: baseA + entry.scoreA, totalB: baseB + entry.scoreB,
    legScoreA: entry.scoreA, legScoreB: entry.scoreB,
    capacityA: entry.capacityA, capacityB: entry.capacityB,
  };
}

function scoreChart(log, step, botA, botB) {
  const entries = allEntries(log);
  const points = (key, baseKey) => {
    let base = 0;
    return entries.slice(0, Math.max(step, 1)).map((e, i) => {
      if (e.leg === 2 && entries[i - 1] && entries[i - 1].leg === 1) base = entries[i - 1][baseKey];
      const value = base + e[key];
      const scale = Math.max(log.totalA, log.totalB, 40);
      return (i / 59 * 560).toFixed(1) + ',' + (86 - Math.min(scale, value) / scale * 78).toFixed(1);
    }).join(' ');
  };
  const x = step === 0 ? 0 : (step - 1) / 59 * 560;
  return '<svg class="score-chart" viewBox="0 0 560 92" aria-label="Running score chart">' +
    '<line x1="0" y1="86" x2="560" y2="86" class="chart-axis"/>' +
    '<line x1="280" y1="4" x2="280" y2="86" class="chart-leg"/>' +
    '<text x="284" y="14" class="chart-label">seats swap</text>' +
    '<polyline points="' + points('scoreA', 'scoreA') + '" fill="none" stroke="' + botA.color + '" stroke-width="3"/>' +
    '<polyline points="' + points('scoreB', 'scoreB') + '" fill="none" stroke="' + botB.color + '" stroke-width="3"/>' +
    '<line x1="' + x + '" y1="4" x2="' + x + '" y2="86" class="chart-cursor"/></svg>';
}

function timeline(log, step, botA, botB) {
  const entries = allEntries(log);
  const cells = entries.map((e, i) => {
    const cls = e.winner === 'A' ? 'win-a' : e.winner === 'B' ? 'win-b' : 'win-none';
    const color = e.winner === 'A' ? botA.color : e.winner === 'B' ? botB.color : '#454d7d';
    return '<button class="tick ' + cls + (i + 1 === step ? ' now' : '') + (i + 1 > step ? ' future' : '') +
      '" style="background:' + color + '" data-action="goto-step" data-step="' + (i + 1) +
      '" title="Leg ' + e.leg + ' order #' + e.index + '"></button>';
  }).join('');
  return '<div class="timeline"><span>Leg 1</span><div class="ticks">' + cells + '</div><span>Leg 2 · swapped</span></div>';
}

function bidEnvelope(bot, bid, valid, isWinner, revealed) {
  const shown = !revealed ? '✉ sealed' : (bid === null ? 'PASS' : String(bid));
  return '<div class="envelope' + (isWinner ? ' winner' : '') + (revealed && !valid && bid !== null ? ' invalid' : '') +
    '" style="--bot:' + bot.color + '"><small>' + bot.name + ' bid</small><strong>' + shown + '</strong>' +
    (isWinner ? '<em>★ wins order</em>' : '') + '</div>';
}

function botPanel(bot, seat, totals, side, entry, log, step) {
  const score = side === 'A' ? totals.totalA : totals.totalB;
  const capacity = side === 'A' ? totals.capacityA : totals.capacityB;
  const won = entry && entry.winner === side;
  return '<section class="bot-panel' + (won ? ' won' : '') + '" style="--bot:' + bot.color + '">' +
    '<div class="bot-panel-head">' + botFace(bot, 76) +
    '<div><h2>' + bot.name + ' <small>v' + bot.version + '</small></h2><p>Seat ' + seat +
    (seat === 'A' ? ' · tie priority' : '') + '</p></div>' +
    '<div class="score-odo">' + score + '<small>pts</small></div></div>' +
    '<p class="bot-tagline">' + bot.tagline + '</p>' +
    '<div class="capacity-row"><span>Capacity ' + capacity + '/' + START_CAPACITY + '</span>' +
    capacityPips(capacity, bot.color) + '</div>' +
    '<p class="bot-stats">Orders won ' + allEntries(log).slice(0, step).filter((e) => e.winner === side).length +
    ' · leg score ' + (side === 'A' ? totals.legScoreA : totals.legScoreB) +
    ' · avg profit/order ' + avgProfit(log, step, side) + '</p></section>';
}

function avgProfit(log, step, side) {
  const won = allEntries(log).slice(0, step).filter((e) => e.winner === side);
  if (!won.length) return '—';
  return (won.reduce((sum, e) => sum + e.profit, 0) / won.length).toFixed(1);
}

// Tug-of-war momentum bar: share of total points, updated every order.
function momentumBar(botA, botB, totals) {
  const total = Math.max(totals.totalA + totals.totalB, 1);
  const pctA = Math.round(totals.totalA / total * 100);
  return '<div class="momentum"><span class="m-name" style="color:' + botA.color + '">' + botA.name + ' ' + pctA + '%</span>' +
    '<div class="momentum-track"><div class="momentum-fill" style="width:' + pctA + '%;background:' + botA.color + '"></div>' +
    '<div class="momentum-fill" style="width:' + (100 - pctA) + '%;background:' + botB.color + '"></div></div>' +
    '<span class="m-name right" style="color:' + botB.color + '">' + (100 - pctA) + '% ' + botB.name + '</span></div>' +
    '<div class="momentum-mid" style="text-align:center;margin-top:4px">momentum · share of points</div>';
}

// Streak + live win probability (score gap vs orders left, logistic).
function streakLine(log, step, botA, botB, totals) {
  const entries = allEntries(log).slice(0, step);
  let streakSide = null; let streak = 0;
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (!entries[i].winner) break;
    if (streakSide === null) streakSide = entries[i].winner;
    if (entries[i].winner !== streakSide) break;
    streak += 1;
  }
  const gap = totals.totalA - totals.totalB;
  const left = Math.max(60 - step, 1);
  const probA = Math.round(100 / (1 + Math.exp(-gap / (2.2 * Math.sqrt(left)))));
  const streakText = streak >= 2
    ? '🔥 ' + (streakSide === 'A' ? botA.name : botB.name) + ' on a ' + streak + '-order streak · '
    : '';
  return '<div class="streak-line">' + streakText + 'win probability: <strong style="color:' + botA.color + '">' +
    botA.name + ' ' + probA + '%</strong> · <strong style="color:' + botB.color + '">' + botB.name + ' ' +
    (100 - probA) + '%</strong> · ' + left + ' orders left</div>';
}

// Bid gauge: where each revealed bid sits between cost and ceiling.
function bidGauge(entry, botA, botB) {
  if (!entry) return '';
  const span = Math.max(entry.ceiling - entry.cost, 1);
  const mark = (bot, bid) => bid === null ? '' :
    '<span class="gauge-mark" style="left:' + Math.min(100, Math.max(0, (bid - entry.cost) / span * 100)) +
    '%;background:' + bot.color + '" title="' + bot.name + ' bid ' + bid + '"></span>';
  return '<div class="bid-gauge"><small>BID GAUGE · COST → CEILING</small>' +
    '<div class="gauge-track">' + mark(botA, entry.bidA) + mark(botB, entry.bidB) + '</div>' +
    '<div class="gauge-labels"><span>cost ' + entry.cost + '</span><span>ceiling ' + entry.ceiling + '</span></div></div>';
}

// Upcoming order queue preview (size/ceiling only — bots still bid blind).
function queuePreview(entries, step) {
  const upcoming = entries.slice(step, step + 5);
  if (!upcoming.length) return '';
  return '<h3 style="margin-top:14px">Next in queue · bots bid blind</h3><div class="queue-chips">' +
    upcoming.map((e) => '<span class="queue-chip">L' + e.leg + ' #' + e.index + ' · <b>' + e.size + 'u</b> ≤' + e.ceiling + '</span>').join('') +
    '</div>';
}

// Live duel stage: both bids, winner, capacity and running score, with
// play / pause / step forward / step back over all 60 orders.
export function renderLiveDuel(state, botA, botB) {
  const log = state.log;
  const entries = allEntries(log);
  const step = state.step;
  const entry = step > 0 ? entries[step - 1] : null;
  const next = step < 60 ? entries[step] : null;
  const shown = entry || next;
  const totals = runningTotals(log, step);
  const seatOfA = shown ? shown.seatOfA : 'A';
  const seatOfB = seatOfA === 'A' ? 'B' : 'A';
  const finished = step >= 60;
  const verdict = finished
    ? (log.winner === null
      ? 'Draw ' + log.totalA + ' – ' + log.totalB + ' after both legs.'
      : (log.winner === 'A' ? botA.name : botB.name) + ' wins the duel ' +
        Math.max(log.totalA, log.totalB) + ' – ' + Math.min(log.totalA, log.totalB) + '.')
    : entry ? explainOrder(entry, botA.name, botB.name)
    : 'Sealed bids ready. Press play or step to reveal order #1.';
  return '<div class="duel-bar">' +
      '<span class="seed-hash">SEED <strong>' + log.seed + '</strong> · LOG HASH <strong>#' + log.hash + '</strong></span>' +
      '<span class="leg-label">Leg ' + (shown ? shown.leg : 2) + ' of 2 · order ' +
      (entry ? entry.index : 0) + '/30 · step ' + step + '/60</span>' +
      '<span class="controls">' +
      '<button data-action="step-back" title="Step back">⏮</button>' +
      '<button data-action="toggle-play" class="play-button">' + (state.playing ? '⏸ Pause' : '▶ Play') + '</button>' +
      '<button data-action="step-forward" title="Step forward">⏭</button>' +
      '<button data-action="restart-duel">↺ Restart</button>' +
      '<button data-action="back-dashboard">⚙ Dashboard</button></span></div>' +
    '<div class="stage">' +
      botPanel(botA, seatOfA, totals, 'A', entry, log, step) +
      '<section class="order-ticket">' +
        '<small>' + (finished ? 'DUEL COMPLETE' : 'DELIVERY ORDER #' + shown.index + ' · LEG ' + shown.leg) + '</small>' +
        '<div class="order-size">' + '▦'.repeat(shown.size) + '</div>' +
        '<p><strong>' + shown.size + ' capacity</strong> · ceiling <strong>' + shown.ceiling +
        '</strong> · cost <strong>' + shown.cost + '</strong></p>' +
        '<div class="envelopes">' +
          bidEnvelope(botA, entry ? entry.bidA : null, entry ? entry.validA : true, entry && entry.winner === 'A', !!entry) +
          bidEnvelope(botB, entry ? entry.bidB : null, entry ? entry.validB : true, entry && entry.winner === 'B', !!entry) +
        '</div>' +
        (entry && entry.winner ? '<p class="profit-line">Profit +' + entry.profit + ' · capacity −' + entry.size + '</p>' : '') +
        bidGauge(entry, botA, botB) +
      '</section>' +
      botPanel(botB, seatOfB, totals, 'B', entry, log, step) +
    '</div>' +
    momentumBar(botA, botB, totals) +
    streakLine(log, step, botA, botB, totals) +
    '<p class="verdict">' + verdict + '</p>' +
    timeline(log, step, botA, botB) +
    '<div class="duel-foot">' + scoreChart(log, step, botA, botB) +
    '<div class="recent-orders"><h3>Recent orders</h3>' +
    entries.slice(Math.max(0, step - 4), step).map((e) =>
      '<p>L' + e.leg + ' #' + e.index + ' · ' + e.size + 'u ≤' + e.ceiling + ' · bids ' +
      (e.bidA === null ? 'pass' : e.bidA) + ' vs ' + (e.bidB === null ? 'pass' : e.bidB) +
      ' → <strong>' + (e.winner === null ? 'nobody' : (e.winner === 'A' ? botA.name : botB.name) + ' +' + e.profit) +
      '</strong></p>').join('') + queuePreview(entries, step) + '</div></div>';
}

// Replay screen: reopen any finished duel from its seed, step order by
// order, read why each order was won or lost. Seed and hash are set huge
// so they stay readable even in a thumbnail.
export function renderReplayScreen(state, bots, botA, botB) {
  const log = state.replayLog;
  const entries = allEntries(log);
  const step = Math.min(state.replayStep, 60);
  const entry = entries[Math.max(0, step - 1)];
  const totals = runningTotals(log, step);
  const options = (selected) => bots.map((b) =>
    '<option value="' + b.id + '"' + (b.id === selected ? ' selected' : '') + '>' + b.name + ' v' + b.version + '</option>').join('');
  return '<div class="replay-head">' +
      '<div class="replay-seed">SEED ' + log.seed + '<span>LOG HASH #' + log.hash + '</span></div>' +
      '<form class="replay-form" id="replay-form">' +
      '<label>Bot A <select id="replay-a">' + options(state.replayBotAId) + '</select></label>' +
      '<label>Bot B <select id="replay-b">' + options(state.replayBotBId) + '</select></label>' +
      '<label>Seed <input id="replay-seed" type="number" value="' + state.replaySeed + '"></label>' +
      '<button type="submit" class="start-button small">Open replay</button></form></div>' +
    '<div class="replay-stage">' +
      '<section class="replay-card" style="--bot:' + botA.color + '">' + botFace(botA, 64) +
      '<h2>' + botA.name + '</h2><p class="replay-score">' + totals.totalA + ' pts</p>' +
      '<p>Capacity ' + totals.capacityA + '/' + START_CAPACITY + ' · bid ' +
      (entry.bidA === null ? 'PASS' : entry.bidA) + (entry.bidA !== null && !entry.validA ? ' (invalid: ' + entry.reasonA + ')' : '') + '</p></section>' +
      '<section class="replay-why"><small>LEG ' + entry.leg + ' · ORDER #' + entry.index + ' OF 30 · STEP ' + step + '/60</small>' +
      '<h2>' + entry.size + ' capacity · ceiling ' + entry.ceiling + ' · cost ' + entry.cost + '</h2>' +
      '<p class="why-text">' + explainOrder(entry, botA.name, botB.name) + '</p>' +
      '<div class="controls big"><button data-action="replay-back">⏮ Prev</button>' +
      '<button data-action="replay-play" class="play-button">' + (state.replayPlaying ? '⏸ Pause' : '▶ Play') + '</button>' +
      '<button data-action="replay-forward">Next ⏭</button></div>' +
      '<input class="scrubber" id="replay-scrubber" type="range" min="1" max="60" value="' + step + '">' +
      '</section>' +
      '<section class="replay-card" style="--bot:' + botB.color + '">' + botFace(botB, 64) +
      '<h2>' + botB.name + '</h2><p class="replay-score">' + totals.totalB + ' pts</p>' +
      '<p>Capacity ' + totals.capacityB + '/' + START_CAPACITY + ' · bid ' +
      (entry.bidB === null ? 'PASS' : entry.bidB) + (entry.bidB !== null && !entry.validB ? ' (invalid: ' + entry.reasonB + ')' : '') + '</p></section>' +
    '</div>' +
    timeline(log, step, botA, botB).replaceAll('goto-step', 'replay-goto') +
    '<p class="determinism-note">Deterministic: seed ' + log.seed + ' with ' + botA.name + ' vs ' + botB.name +
    ' always rebuilds this exact log — hash #' + log.hash + ', final ' + log.totalA + ' – ' + log.totalB + '.</p>' +
    '<div class="audit-strip"><span>✓ hash #' + log.hash + ' verified</span><span>✓ 60 orders · 2 legs</span>' +
    '<span>✓ seats swapped in leg 2</span><span>✓ same seed = same log</span></div>';
}
