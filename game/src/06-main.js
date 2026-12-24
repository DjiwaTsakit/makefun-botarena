// BotArena boot: screen routing, duel playback timers, sound, and the
// deterministic screenshot scenes (?shot=arena|replay|leaderboard|compare).

import { runDuel } from './01-duel-engine.js';
import { botById, builtinBots, compareVersions } from './02-builtin-bots.js';
import { compareBotVersions, exportDuelLogJson, importDuelLogJson, runLeaderboard } from './03-bot-interface-export-import.js';
import { renderArenaDashboard, renderLiveDuel, renderReplayScreen } from './04-arena-replay-ui.js';
import { renderCompareScreen, renderDeveloperScreen, renderLeaderboardScreen } from './05-leaderboard-compare-developer-ui.js';

const LEADERBOARD_SEED = 5000;
const COMPARE_SEEDS = [4217, 9021, 1337];

const state = {
  screen: 'arena',
  botAId: 'taktik',
  botBId: 'sprint',
  seed: 4217,
  speed: 1,
  sound: true,
  started: false,
  log: null,
  step: 0,
  playing: false,
  replayBotAId: 'taktik',
  replayBotBId: 'marge',
  replaySeed: 9021,
  replayLog: null,
  replayStep: 18,
  replayPlaying: false,
  logJson: '',
  importStatus: '',
  sandboxCode: [
    'if (state.capacityLeft < state.size) return null;',
    'const margin = state.ceiling - state.cost;',
    'if (margin < 3) return null;',
    'return state.cost + Math.ceil(margin / 2);',
  ].join('\n'),
  sandboxResult: '',
};

let playTimer = null;
let audioContext = null;

function beep(frequency, seconds) {
  if (!state.sound) return;
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = 'triangle';
    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + seconds);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + seconds);
  } catch (error) { /* sound is decoration; never break the duel */ }
}

function currentBots() {
  return { botA: botById(state.botAId), botB: botById(state.botBId) };
}

function startDuel() {
  const { botA, botB } = currentBots();
  state.log = runDuel(botA, botB, state.seed);
  state.started = true;
  state.step = 0;
  state.playing = false;
  stopTimer();
}

function openReplay() {
  state.replayLog = runDuel(botById(state.replayBotAId), botById(state.replayBotBId), state.replaySeed);
  state.replayStep = Math.min(state.replayStep, 60) || 1;
  state.replayPlaying = false;
  stopTimer();
}

function stopTimer() {
  if (playTimer) { clearInterval(playTimer); playTimer = null; }
}

function advance(which) {
  if (which === 'arena') {
    if (state.step >= 60) { state.playing = false; stopTimer(); render(); return; }
    state.step += 1;
    const entry = state.log.legs.flatMap((leg) => leg.entries)[state.step - 1];
    beep(entry.winner === 'A' ? 660 : entry.winner === 'B' ? 440 : 220, 0.12);
  } else {
    if (state.replayStep >= 60) { state.replayPlaying = false; stopTimer(); render(); return; }
    state.replayStep += 1;
    beep(520, 0.08);
  }
  render();
}

function togglePlay(which) {
  const playing = which === 'arena' ? state.playing : state.replayPlaying;
  stopTimer();
  if (playing) {
    if (which === 'arena') state.playing = false; else state.replayPlaying = false;
  } else {
    if (which === 'arena') { if (state.step >= 60) state.step = 0; state.playing = true; }
    else { if (state.replayStep >= 60) state.replayStep = 1; state.replayPlaying = true; }
    playTimer = setInterval(() => advance(which), 900 / state.speed);
  }
  render();
}

function render() {
  const app = document.getElementById('app');
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.screen === state.screen);
  });
  if (state.screen === 'arena') {
    const { botA, botB } = currentBots();
    app.innerHTML = state.started
      ? renderLiveDuel(state, botA, botB)
      : renderArenaDashboard(state, builtinBots());
  } else if (state.screen === 'replay') {
    app.innerHTML = renderReplayScreen(
      state, builtinBots(), botById(state.replayBotAId), botById(state.replayBotBId));
    const form = document.getElementById('replay-form');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      state.replayBotAId = document.getElementById('replay-a').value;
      state.replayBotBId = document.getElementById('replay-b').value;
      state.replaySeed = Number(document.getElementById('replay-seed').value) || 1;
      state.replayStep = 1;
      openReplay();
      render();
    });
    document.getElementById('replay-scrubber').addEventListener('input', (event) => {
      state.replayStep = Number(event.target.value);
      render();
    });
  } else if (state.screen === 'leaderboard') {
    app.innerHTML = renderLeaderboardScreen(runLeaderboard(builtinBots(), runDuel, LEADERBOARD_SEED), LEADERBOARD_SEED);
  } else if (state.screen === 'compare') {
    const { before, after } = compareVersions();
    const opponents = [botById('sprint'), botById('marge'), botById('endspurt')];
    app.innerHTML = renderCompareScreen(compareBotVersions(before, after, opponents, COMPARE_SEEDS, runDuel));
  } else {
    app.innerHTML = renderDeveloperScreen(state);
  }
}

function handleAction(action, element) {
  if (action === 'pick-a' || action === 'pick-b') {
    if (action === 'pick-a') state.botAId = element.dataset.bot;
    else state.botBId = element.dataset.bot;
    beep(700, 0.06);
  } else if (action === 'start-duel') {
    state.seed = Number(document.getElementById('seed-input').value) || 1;
    state.speed = Number(document.getElementById('speed-input').value) || 1;
    state.sound = document.getElementById('sound-input').checked;
    startDuel();
    togglePlay('arena');
    return;
  } else if (action === 'toggle-play') { togglePlay('arena'); return; }
  else if (action === 'step-forward') { state.playing = false; stopTimer(); advance('arena'); return; }
  else if (action === 'step-back') { state.playing = false; stopTimer(); state.step = Math.max(0, state.step - 1); }
  else if (action === 'goto-step') { state.playing = false; stopTimer(); state.step = Number(element.dataset.step); }
  else if (action === 'restart-duel') { startDuel(); }
  else if (action === 'back-dashboard') { state.started = false; state.playing = false; stopTimer(); }
  else if (action === 'replay-play') { togglePlay('replay'); return; }
  else if (action === 'replay-forward') { state.replayPlaying = false; stopTimer(); advance('replay'); return; }
  else if (action === 'replay-back') { state.replayPlaying = false; stopTimer(); state.replayStep = Math.max(1, state.replayStep - 1); }
  else if (action === 'replay-goto') { state.replayPlaying = false; stopTimer(); state.replayStep = Number(element.dataset.step); }
  else if (action === 'export-log') {
    const { botA, botB } = currentBots();
    state.logJson = exportDuelLogJson(state.log || runDuel(botA, botB, state.seed));
    state.importStatus = 'Exported duel seed ' + state.seed + ' — copy it, share it, re-import it anywhere.';
  } else if (action === 'import-log') {
    const text = document.getElementById('log-json').value;
    const result = importDuelLogJson(text);
    if (!result.ok) {
      state.importStatus = 'Import refused: ' + result.error;
    } else {
      state.replayLog = result.log;
      state.replayBotAId = result.log.botA;
      state.replayBotBId = result.log.botB;
      state.replaySeed = result.log.seed;
      state.replayStep = 1;
      state.screen = 'replay';
      state.importStatus = '';
    }
  } else if (action === 'run-sandbox') {
    state.sandboxCode = document.getElementById('sandbox-code').value;
    try {
      const bidFn = new Function('state', state.sandboxCode);
      const myBot = { id: 'sandbox', name: 'Sandbox', version: '0.1', color: '#7ee081', bid: bidFn };
      const log = runDuel(myBot, botById('taktik'), 4217);
      state.sandboxResult = 'Sandbox ' + log.totalA + ' – ' + log.totalB + ' Taktik (seed 4217, hash #' +
        log.hash + ') — ' + (log.winner === 'A' ? 'your bot wins!' : log.winner === 'B' ? 'Taktik wins, tune and retry.' : 'draw.');
    } catch (error) {
      state.sandboxResult = 'Sandbox error: ' + error.message;
    }
  }
  render();
}

// Deterministic screenshot scenes: same URL, same pixels, every capture.
function stageScreenshot(shot) {
  state.sound = false;
  if (shot === 'arena') {
    state.screen = 'arena'; state.botAId = 'taktik'; state.botBId = 'sprint'; state.seed = 4217;
    startDuel(); state.step = 34;
  } else if (shot === 'replay') {
    state.screen = 'replay'; state.replayBotAId = 'taktik'; state.replayBotBId = 'marge';
    state.replaySeed = 9021; state.replayStep = 9; openReplay(); state.replayStep = 9;
  } else if (shot === 'leaderboard') state.screen = 'leaderboard';
  else if (shot === 'compare') state.screen = 'compare';
  else if (shot === 'dashboard') { state.screen = 'arena'; state.started = false; }
  else if (shot === 'developer') state.screen = 'developer';
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.screen = tab.dataset.screen;
    state.playing = false; state.replayPlaying = false; stopTimer();
    if (state.screen === 'replay' && !state.replayLog) openReplay();
    render();
  });
});
document.getElementById('app').addEventListener('click', (event) => {
  const element = event.target.closest('[data-action]');
  if (element) handleAction(element.dataset.action, element);
});
document.addEventListener('keydown', (event) => {
  if (event.target.matches('input, textarea, select')) return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (state.screen === 'arena' && state.started) togglePlay('arena');
    else if (state.screen === 'replay') togglePlay('replay');
  } else if (event.key === 'ArrowRight') {
    if (state.screen === 'arena' && state.started) { state.playing = false; stopTimer(); advance('arena'); }
    else if (state.screen === 'replay') { state.replayPlaying = false; stopTimer(); advance('replay'); }
  } else if (event.key === 'd' && state.screen === 'arena') {
    state.started = false; state.playing = false; stopTimer(); render();
  } else if (event.key === 'ArrowLeft') {
    if (state.screen === 'arena' && state.started) { state.step = Math.max(0, state.step - 1); render(); }
    else if (state.screen === 'replay') { state.replayStep = Math.max(1, state.replayStep - 1); render(); }
  }
});

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) stageScreenshot(shot);
else openReplay();
render();
