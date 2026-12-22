// Built-in deterministic bots. A bot is a plain object with a bid(state)
// function: it receives only the visible state (order size, ceiling, cost,
// own capacity and score, orders left, public history) and returns one
// integer bid or null to pass. Same state in, same bid out — always.

import { seededRandom } from './01-duel-engine.js';

function clampBid(state, wanted) {
  if (state.capacityLeft < state.size) return null;
  const bid = Math.round(wanted);
  if (bid <= state.cost || bid > state.ceiling) return null;
  return bid;
}

// Sprint bids a whisker above cost to win volume and burn capacity fast.
export function botSprint() {
  return {
    id: 'sprint', name: 'Sprint', version: '1.0', color: '#ffb02e',
    tagline: 'Bids low on small orders, wins volume, empties the truck early.',
    bid(state) {
      const margin = state.ceiling - state.cost;
      if (margin < 3) return null;
      if (state.size >= 4 && margin < 9 && state.ordersLeft > 8) return null;
      return clampBid(state, state.cost + Math.max(1, Math.round(margin * 0.3)));
    },
  };
}

// Marge only takes orders that pay a fat margin, near the ceiling.
export function botMarge() {
  return {
    id: 'marge', name: 'Marge', version: '1.0', color: '#2fd4c4',
    tagline: 'Margin first: bids high, passes thin orders.',
    bid(state) {
      const margin = state.ceiling - state.cost;
      if (margin < 4) return null;
      return clampBid(state, state.cost + Math.max(2, Math.round(margin * 0.68)));
    },
  };
}

// Taktik adapts: scarce capacity or many orders left means bid for margin;
// spare capacity late means drop the price and fill the truck.
export function botTaktik(version) {
  const v2 = version === '2.0';
  return {
    id: v2 ? 'taktik-v2' : 'taktik', name: 'Taktik', version: version || '1.0',
    color: '#ff7a59',
    tagline: v2
      ? 'v2: sharper late fill, guards capacity for fat orders.'
      : 'Adapts to remaining capacity and orders left.',
    bid(state) {
      const margin = state.ceiling - state.cost;
      if (margin < 2) return null;
      const capacityPerOrder = state.capacityLeft / Math.max(1, state.ordersLeft);
      let share; // share of the margin it tries to keep
      if (capacityPerOrder < 0.8) share = v2 ? 0.82 : 0.7;       // scarce: be picky
      else if (capacityPerOrder > 2.2) share = v2 ? 0.25 : 0.3;  // spare: fill up
      else share = v2 ? 0.62 : 0.52;
      if (state.ordersLeft <= 4 && state.capacityLeft >= state.size) share = Math.min(share, 0.15);
      if (v2 && margin >= 10 && capacityPerOrder >= 0.8) share = Math.max(share, 0.7);
      return clampBid(state, state.cost + Math.max(1, Math.round(margin * share)));
    },
  };
}

// Zufall-fix looks random but is seeded from the visible state, so every
// replay of the same duel bids identically.
export function botZufallFix() {
  return {
    id: 'zufall-fix', name: 'Zufall-fix', version: '1.0', color: '#b18cff',
    tagline: 'Seeded pseudo-random bids; wild, yet replayable.',
    bid(state) {
      const margin = state.ceiling - state.cost;
      if (margin < 3 || state.capacityLeft < state.size) return null;
      const random = seededRandom(
        state.seed * 1000003 + state.leg * 10007 + state.orderIndex * 101 +
        (state.seat === 'A' ? 7 : 13),
      );
      if (random() < 0.12) return null;
      return clampBid(state, state.cost + Math.max(1, Math.round(margin * (0.25 + random() * 0.55))));
    },
  };
}

// Kalkül prices by profit per capacity unit and refuses anything under
// its rate, whatever the order size.
export function botKalkuel() {
  return {
    id: 'kalkuel', name: 'Kalkül', version: '1.0', color: '#7ee081',
    tagline: 'Profit per unit or nothing: a rate card with teeth.',
    bid(state) {
      const rate = state.ordersLeft <= 6 ? 0.8 : 1.55; // points per unit wanted
      return clampBid(state, state.cost + Math.ceil(state.size * rate));
    },
  };
}

// Endspurt hoards capacity through the first half, then underbids
// everything it can still carry.
export function botEndspurt() {
  return {
    id: 'endspurt', name: 'Endspurt', version: '1.0', color: '#ff5d8f',
    tagline: 'Sleeps early, sprints the last ten orders.',
    bid(state) {
      const margin = state.ceiling - state.cost;
      if (state.ordersLeft > 22) {
        return margin >= 9 ? clampBid(state, state.cost + Math.round(margin * 0.65)) : null;
      }
      if (state.ordersLeft > 12) return clampBid(state, state.cost + Math.max(1, Math.round(margin * 0.45)));
      return clampBid(state, state.cost + Math.max(1, Math.round(margin * 0.2)));
    },
  };
}

// Every bot the arena ships with. Taktik appears in two versions so the
// version-comparison screen has a real before/after pair out of the box.
export function builtinBots() {
  return [botSprint(), botMarge(), botTaktik('1.0'), botZufallFix(), botKalkuel(), botEndspurt()];
}

export function botById(id) {
  if (id === 'taktik-v2') return botTaktik('2.0');
  return builtinBots().find((bot) => bot.id === id) || botSprint();
}

export function compareVersions() {
  return { before: botTaktik('1.0'), after: botTaktik('2.0') };
}
