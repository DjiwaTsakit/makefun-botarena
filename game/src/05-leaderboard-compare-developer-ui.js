// Leaderboard, version-comparison and developer screens, all driven by
// the real duel engine — no hard-coded results anywhere.

import { botFace } from './04-arena-replay-ui.js';
import { BOT_INTERFACE } from './03-bot-interface-export-import.js';

// Round-robin table: every pair, both seat orders, 3/1/0 league points.
export function renderLeaderboardScreen(leaderboard, baseSeed) {
  const rows = leaderboard.rows.map((row, i) =>
    '<tr' + (i === 0 ? ' class="champion"' : '') + '><td class="rank">' + (i + 1) + '</td>' +
    '<td class="lb-bot">' + botFace(row.bot, 38) + '<strong>' + row.bot.name + '</strong> <small>v' + row.bot.version + '</small></td>' +
    '<td>' + row.played + '</td><td>' + row.wins + '</td><td>' + row.draws + '</td><td>' + row.losses + '</td>' +
    '<td class="lb-points">' + row.points + '</td><td>' + row.averageScore.toFixed(1) +
    '</td><td class="lb-elo">' + row.elo + '</td></tr>').join('');
  const fixtures = leaderboard.fixtures.map((f) =>
    '<span class="fixture">' + f.home + ' ' + f.totalHome + '–' + f.totalAway + ' ' + f.away +
    ' <small>seed ' + f.seed + '</small></span>').join('');
  const podium = [leaderboard.rows[1], leaderboard.rows[0], leaderboard.rows[2]].map((row, i) =>
    '<section class="podium-card' + (i === 1 ? ' first' : '') + '"><div class="medal">' +
    ['🥈', '🥇', '🥉'][i] + '</div>' + botFace(row.bot, i === 1 ? 84 : 64) +
    '<h2>' + row.bot.name + '</h2><p class="p-points">' + row.points + ' pts</p>' +
    '<p>' + row.wins + 'W · ' + row.draws + 'D · ' + row.losses + 'L · avg ' + row.averageScore.toFixed(1) + '</p></section>').join('');
  return '<div class="screen-head"><h1>🏆 Leaderboard</h1><p>Round-robin of all six built-in bots — ' +
    'each pair in both seat orders, fixed seeds from ' + baseSeed + '. 3 points per duel win, 1 per draw.</p></div>' +
    '<div class="podium">' + podium + '</div>' +
    '<table class="leaderboard"><thead><tr><th>#</th><th>Bot</th><th>Played</th><th>W</th><th>D</th><th>L</th>' +
    '<th>League pts</th><th>Avg score</th><th>Elo</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<h3 class="fixtures-title">All ' + leaderboard.fixtures.length + ' fixtures (both seat orders)</h3><div class="fixtures">' + fixtures + '</div>';
}

// Version comparison: X and Y against the same three opponents on the
// same seeds, with every order whose result changed listed below.
export function renderCompareScreen(comparison) {
  const { before, after, matches, changedOrders } = comparison;
  const maxScore = Math.max(...matches.flatMap((m) => [m.beforeScore, m.afterScore]));
  const matchRows = matches.map((m) =>
    '<div class="compare-row"><div class="compare-opp">' + botFace(m.opponent, 44) +
    '<div><strong>vs ' + m.opponent.name + '</strong><small>seed ' + m.seed + ' · identical orders</small></div></div>' +
    '<div class="compare-bars">' +
    '<p><span>v' + before.version + ' ' + m.beforeScore + '</span><i style="width:' + (m.beforeScore / maxScore * 100) + '%;background:#8b93b8"></i></p>' +
    '<p><span>v' + after.version + ' ' + m.afterScore + '</span><i style="width:' + (m.afterScore / maxScore * 100) + '%;background:' + after.color + '"></i></p>' +
    '</div><div class="compare-diff ' + (m.difference >= 0 ? 'up' : 'down') + '">' +
    (m.difference >= 0 ? '+' : '') + m.difference + '</div></div>').join('');
  const changed = changedOrders.slice(0, 5).map((c) =>
    '<tr><td>vs ' + c.opponent + '</td><td>L' + c.leg + ' #' + c.index + '</td><td>' + c.size + 'u ≤' + c.ceiling + '</td>' +
    '<td>' + (c.bidBefore === null ? 'pass' : c.bidBefore) + ' → ' + (c.bidAfter === null ? 'pass' : c.bidAfter) + '</td>' +
    '<td>' + winnerLabel(c.winnerBefore, before) + ' → ' + winnerLabel(c.winnerAfter, after) + '</td>' +
    '<td>' + c.profitBefore + ' → ' + c.profitAfter + '</td></tr>').join('');
  return '<div class="screen-head"><h1>⚖ Version comparison</h1><p>' + before.name + ' v' + before.version +
    ' vs ' + after.name + ' v' + after.version + ' — same three opponents, same seeds, identical order sequences.</p></div>' +
    '<div class="compare-total"><span>' + before.name + ' v' + before.version + '<strong>' + comparison.totalBefore + '</strong></span>' +
    '<span class="compare-arrow">→</span><span>' + after.name + ' v' + after.version + '<strong>' + comparison.totalAfter + '</strong></span>' +
    '<span class="compare-diff big ' + (comparison.difference >= 0 ? 'up' : 'down') + '">' +
    (comparison.difference >= 0 ? '+' : '') + comparison.difference + ' pts</span></div>' +
    '<p class="compare-verdict">Verdict: v' + after.version + ' ' +
    (comparison.difference >= 0 ? 'outscores' : 'trails') + ' v' + before.version + ' by ' +
    Math.abs(comparison.difference) + ' pts across ' + matches.length +
    ' identical-seed matches — ' + changedOrders.length + ' of 180 orders changed hands or price.</p>' +
    matchRows +
    '<h3 class="fixtures-title">' + changedOrders.length + ' orders changed between versions (first 5)</h3>' +
    '<table class="changed-table"><thead><tr><th>Match</th><th>Order</th><th>Size/ceiling</th><th>Bid v' +
    before.version + ' → v' + after.version + '</th><th>Winner</th><th>Profit</th></tr></thead><tbody>' +
    changed + '</tbody></table>';
}

function winnerLabel(winner, versionBot) {
  if (winner === null) return 'nobody';
  return winner === 'A' ? versionBot.name + ' v' + versionBot.version : 'opponent';
}

// Developer page: the bot interface, a copy-paste example bot, and JSON
// export/import of a full duel log with hash verification on import.
export function renderDeveloperScreen(state) {
  const fields = BOT_INTERFACE.receives.map(([name, type, note]) =>
    '<tr><td><code>' + name + '</code></td><td>' + type + '</td><td>' + note + '</td></tr>').join('');
  return '<div class="screen-head"><h1>🛠 Developer page</h1><p>A bot is a JavaScript object whose ' +
    '<code>bid(state)</code> receives the visible state and returns one integer bid, or <code>null</code> to pass. ' +
    'It never sees the opponent\'s hidden bid. Return: ' + BOT_INTERFACE.returns + '.</p></div>' +
    '<div class="developer-grid"><section><h3>Visible state</h3>' +
    '<table class="interface-table"><thead><tr><th>Field</th><th>Type</th><th>Meaning</th></tr></thead><tbody>' +
    fields + '</tbody></table>' +
    '<h3>Add your bot</h3><p>Drop the object into <code>game/src/02-builtin-bots.js</code>, add it to ' +
    '<code>builtinBots()</code>, and it appears in the dashboard, leaderboard and replays. Keep it ' +
    'deterministic: derive any randomness from <code>state.seed</code>, never <code>Math.random()</code>.</p></section>' +
    '<section><h3>Example bot</h3><pre class="code-block">' + escapeHtml(BOT_INTERFACE.example) + '</pre>' +
    '<h3>Duel log JSON — export / import</h3>' +
    '<textarea id="log-json" rows="9" placeholder="Export the current duel, or paste a duel log JSON here and import it as a replay.">' +
    escapeHtml(state.logJson || '') + '</textarea>' +
    '<div class="controls"><button data-action="export-log" class="play-button">⬇ Export current duel</button>' +
    '<button data-action="import-log">⬆ Import as replay</button></div>' +
    (state.importStatus ? '<p class="import-status">' + escapeHtml(state.importStatus) + '</p>' : '') +
    '<h3>Bot sandbox — test your bot now</h3><p>Paste a <code>bid(state)</code> function body, ' +
    'run it against Taktik on seed 4217 (both legs, seats swapped), no reload needed.</p>' +
    '<textarea id="sandbox-code" rows="7">' + escapeHtml(state.sandboxCode || '') + '</textarea>' +
    '<div class="controls"><button data-action="run-sandbox" class="play-button">▶ Run sandbox duel</button></div>' +
    (state.sandboxResult ? '<p class="import-status">' + escapeHtml(state.sandboxResult) + '</p>' : '') +
    '</section></div>';
}

export function escapeHtml(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
