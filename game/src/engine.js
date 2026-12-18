// The rules of the duel: ember, hands, boards, combat, keywords and spells.
// The engine is pure state plus events — rendering and sound live elsewhere,
// so the AI and the player resolve every action through the same code.

import { CARD_BY_ID, buildDeck, buildOpponentDeck } from './cards.js';

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
let uid = 1;

export function makeSide(hero, hp, deckIds) {
  return {
    hero, hp, maxHp: hp, armor: 0,
    ember: 0, emberMax: 0, fatigue: 0,
    deck: deckIds.slice(), hand: [], board: [],
    powerUsed: false, cardsPlayed: 0, summoned: 0, damageDealt: 0, biggestHit: 0,
  };
}

export function newDuel({ hero, opponent, difficulty, rng }) {
  const state = {
    rng, turn: 0, active: 'player', over: null, log: [],
    player: makeSide(hero, 30, buildDeck(hero, rng)),
    foe: makeSide(opponent, difficulty.hp, buildOpponentDeck(rng)),
    difficulty,
  };
  drawCards(state, 'player', 4);
  drawCards(state, 'foe', difficulty.id === 'warlord' ? 5 : 4);
  state.foe.hand.push('ember-coin');
  return state;
}

export const other = (side) => (side === 'player' ? 'foe' : 'player');
export const cardOf = (id) => CARD_BY_ID[id];

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCards(state, side, count, events = []) {
  const s = state[side];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageHero(state, side, s.fatigue, events, 'fatigue');
      logLine(state, `${s.hero.name.split(',')[0]} is out of cards — fatigue ${s.fatigue}!`);
      continue;
    }
    const id = s.deck.pop();
    if (s.hand.length >= HAND_LIMIT) {
      logLine(state, `${cardOf(id).name} burned away — hand full.`);
    } else {
      s.hand.push(id);
      events.push({ type: 'draw', side });
    }
  }
  return events;
}

export function startTurn(state, side, events = []) {
  state.active = side;
  if (side === 'player') state.turn += 1;
  const s = state[side];
  s.emberMax = Math.min(10, s.emberMax + 1);
  s.ember = s.emberMax;
  s.powerUsed = false;
  for (const m of s.board) {
    if (m.frozen) { m.frozen = false; m.canAttack = false; m.justFrozen = true; }
    else m.canAttack = true;
  }
  drawCards(state, side, 1, events);
  logLine(state, `— Turn ${state.turn}: ${side === 'player' ? 'your move' : 'Morvain moves'} (${s.emberMax} ember) —`);
  return events;
}

export function summon(state, side, cardId, events = []) {
  const card = cardOf(cardId);
  const s = state[side];
  const minion = {
    uid: uid++, cardId, name: card.name, court: card.court, art: card.art, shape: card.shape,
    atk: card.atk, hp: card.hp, maxHp: card.hp, cost: card.cost,
    keys: card.keys.slice(), text: card.text,
    shield: card.keys.includes('Shield'),
    canAttack: card.keys.includes('Swift'), frozen: false, justSummoned: true,
  };
  s.board.push(minion);
  s.summoned += 1;
  events.push({ type: 'summon', side, uid: minion.uid, name: card.name });
  logLine(state, `${side === 'player' ? 'You summon' : 'Morvain summons'} ${card.name} (${card.atk}/${card.hp}).`);
  if (card.surge) resolveSurge(state, side, card, minion, events);
  return minion;
}

function randomEnemy(state, side) {
  const foes = state[other(side)].board;
  return foes.length ? state.rng.pick(foes) : null;
}

export function resolveSurge(state, side, card, minion, events) {
  const surge = card.surge;
  const foeSide = other(side);
  if (surge.type === 'draw') drawCards(state, side, surge.amount, events);
  if (surge.type === 'heal') healHero(state, side, surge.amount, events);
  if (surge.type === 'armor') { state[side].armor += surge.amount; events.push({ type: 'armor', side, amount: surge.amount }); }
  if (surge.type === 'ping') {
    const target = randomEnemy(state, side);
    if (target) damageMinion(state, foeSide, target, surge.amount, events, minion);
    else damageHero(state, foeSide, surge.amount, events, card.name);
  }
  if (surge.type === 'aoe-enemy') {
    for (const m of [...state[foeSide].board]) damageMinion(state, foeSide, m, surge.amount, events, minion);
    damageHero(state, foeSide, surge.amount, events, card.name);
  }
  if (surge.type === 'freeze-random') {
    const target = randomEnemy(state, side);
    if (target) { target.frozen = true; events.push({ type: 'freeze', side: foeSide, uid: target.uid }); }
  }
  if (surge.type === 'buff-all') {
    for (const m of state[side].board) { m.atk += surge.amount; m.hp += surge.amount; m.maxHp += surge.amount; }
    events.push({ type: 'buff', side });
  }
  sweepDead(state, events);
}

export function healHero(state, side, amount, events = []) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed;
  if (healed > 0) events.push({ type: 'heal', side, amount: healed });
  return healed;
}

export function damageHero(state, side, amount, events = [], source = '') {
  const s = state[side];
  const absorbed = Math.min(s.armor, amount);
  s.armor -= absorbed;
  const dealt = amount - absorbed;
  s.hp -= dealt;
  events.push({ type: 'hero-hit', side, amount, dealt, absorbed, source });
  if (s.hp <= 0 && !state.over) {
    state.over = side === 'foe' ? 'win' : 'lose';
    logLine(state, side === 'foe' ? 'Morvain falls! The court is yours.' : 'Your hero falls. Morvain collects.');
  }
  return dealt;
}

export function damageMinion(state, side, minion, amount, events = [], source = null) {
  if (amount <= 0) return 0;
  if (minion.shield) {
    minion.shield = false;
    events.push({ type: 'shield-pop', side, uid: minion.uid });
    logLine(state, `${minion.name}'s Shield shatters.`);
    return 0;
  }
  minion.hp -= amount;
  events.push({ type: 'hit', side, uid: minion.uid, amount });
  if (source && source.keys?.includes('Venom') && minion.hp > 0) {
    minion.hp = 0;
    events.push({ type: 'venom', side, uid: minion.uid });
    logLine(state, `Venom claims ${minion.name}.`);
  }
  return amount;
}

// Remove fallen champions, firing Ashes effects. Loops, because Ashes can kill.
export function sweepDead(state, events = []) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const side of ['player', 'foe']) {
      const dead = state[side].board.filter((m) => m.hp <= 0);
      if (!dead.length) continue;
      changed = true;
      state[side].board = state[side].board.filter((m) => m.hp > 0);
      for (const m of dead) {
        events.push({ type: 'death', side, uid: m.uid, name: m.name });
        logLine(state, `${m.name} falls to ash.`);
        const ashes = cardOf(m.cardId).ashes;
        if (ashes?.type === 'draw') drawCards(state, side, ashes.amount, events);
        if (ashes?.type === 'armor') { state[side].armor += ashes.amount; events.push({ type: 'armor', side, amount: ashes.amount }); }
        if (ashes?.type === 'hero-ping') damageHero(state, other(side), ashes.amount, events, m.name);
      }
    }
  }
  return events;
}

export function guardsOf(state, side) {
  return state[side].board.filter((m) => m.keys.includes('Guard'));
}

// Legal attack targets for a champion of `side`: Guards first, else anything.
export function attackTargets(state, side) {
  const foeSide = other(side);
  const guards = guardsOf(state, foeSide);
  if (guards.length) return guards.map((m) => ({ kind: 'minion', side: foeSide, uid: m.uid }));
  return [
    ...state[foeSide].board.map((m) => ({ kind: 'minion', side: foeSide, uid: m.uid })),
    { kind: 'hero', side: foeSide },
  ];
}

export function findMinion(state, side, uidToFind) {
  return state[side].board.find((m) => m.uid === uidToFind) || null;
}

export function attack(state, side, attackerUid, target, events = []) {
  const foeSide = other(side);
  const attacker = findMinion(state, side, attackerUid);
  if (!attacker || !attacker.canAttack || attacker.atk <= 0) return events;
  attacker.canAttack = false;
  events.push({ type: 'attack', side, uid: attackerUid, target });
  const stats = state[side];
  if (target.kind === 'hero') {
    const dealt = damageHero(state, foeSide, attacker.atk, events, attacker.name);
    stats.damageDealt += dealt;
    stats.biggestHit = Math.max(stats.biggestHit, attacker.atk);
    if (attacker.keys.includes('Drain')) healHero(state, side, attacker.atk, events);
    logLine(state, `${attacker.name} strikes ${state[foeSide].hero.name.split(',')[0]} for ${attacker.atk}.`);
  } else {
    const defender = findMinion(state, foeSide, target.uid);
    if (!defender) return events;
    logLine(state, `${attacker.name} attacks ${defender.name}.`);
    const dealt = damageMinion(state, foeSide, defender, attacker.atk, events, attacker);
    if (attacker.keys.includes('Drain') && dealt > 0) healHero(state, side, dealt, events);
    if (defender.atk > 0) damageMinion(state, side, attacker, defender.atk, events, defender);
    stats.biggestHit = Math.max(stats.biggestHit, attacker.atk);
  }
  sweepDead(state, events);
  return events;
}

export function canPlay(state, side, cardId) {
  const card = cardOf(cardId);
  const s = state[side];
  if (card.cost > s.ember) return 'Not enough ember.';
  if (card.kind === 'champion' && s.board.length >= BOARD_LIMIT) return 'Your board is full.';
  return null;
}

export function needsTarget(card) {
  return card.kind === 'spell' && ['damage', 'freeze-draw', 'buff', 'stone-skin', 'siphon', 'destroy-big', 'chain', 'refresh-draw'].includes(card.spell);
}

export function legalSpellTargets(state, side, card) {
  const foeSide = other(side);
  const all = [
    ...state.player.board.map((m) => ({ kind: 'minion', side: 'player', uid: m.uid })),
    ...state.foe.board.map((m) => ({ kind: 'minion', side: 'foe', uid: m.uid })),
  ];
  if (card.spell === 'damage' || card.spell === 'chain') return [...all, { kind: 'hero', side: 'player' }, { kind: 'hero', side: 'foe' }];
  if (card.spell === 'freeze-draw') return state[foeSide].board.map((m) => ({ kind: 'minion', side: foeSide, uid: m.uid }));
  if (card.spell === 'buff' || card.spell === 'stone-skin' || card.spell === 'refresh-draw')
    return state[side].board.map((m) => ({ kind: 'minion', side, uid: m.uid }));
  if (card.spell === 'destroy-big') return all.filter((t) => findMinion(state, t.side, t.uid).atk >= card.amount);
  if (card.spell === 'siphon') return all;
  return [];
}

export function playCard(state, side, handIndex, target, events = []) {
  const s = state[side];
  const foeSide = other(side);
  const cardId = s.hand[handIndex];
  const card = cardOf(cardId);
  s.hand.splice(handIndex, 1);
  s.ember -= card.cost;
  s.cardsPlayed += 1;
  events.push({ type: 'play', side, cardId, name: card.name });
  if (card.kind === 'champion') {
    summon(state, side, cardId, events);
    return events;
  }
  logLine(state, `${side === 'player' ? 'You cast' : 'Morvain casts'} ${card.name}.`);
  const targetMinion = target?.kind === 'minion' ? findMinion(state, target.side, target.uid) : null;
  switch (card.spell) {
    case 'coin': s.ember += card.amount; events.push({ type: 'coin', side }); break;
    case 'damage':
      if (target.kind === 'hero') damageHero(state, target.side, card.amount, events, card.name);
      else if (targetMinion) damageMinion(state, target.side, targetMinion, card.amount, events);
      break;
    case 'chain': {
      if (target.kind === 'hero') damageHero(state, target.side, card.amount, events, card.name);
      else if (targetMinion) {
        const board = state[target.side].board;
        const at = board.indexOf(targetMinion);
        damageMinion(state, target.side, targetMinion, card.amount, events);
        for (const n of [board[at - 1], board[at + 1]]) if (n) damageMinion(state, target.side, n, 1, events);
      }
      break;
    }
    case 'aoe': for (const m of [...state[foeSide].board]) damageMinion(state, foeSide, m, card.amount, events); break;
    case 'quake':
      for (const m of [...state.player.board]) damageMinion(state, 'player', m, card.amount, events);
      for (const m of [...state.foe.board]) damageMinion(state, 'foe', m, card.amount, events);
      break;
    case 'draw': drawCards(state, side, card.amount, events); break;
    case 'heal-hero': healHero(state, side, card.amount, events); break;
    case 'heal-draw': healHero(state, side, card.amount, events); drawCards(state, side, 1, events); break;
    case 'freeze-draw':
      if (targetMinion) { targetMinion.frozen = true; events.push({ type: 'freeze', side: target.side, uid: targetMinion.uid }); }
      drawCards(state, side, 1, events);
      break;
    case 'buff':
      if (targetMinion) { targetMinion.atk += 2; targetMinion.hp += 3; targetMinion.maxHp += 3; events.push({ type: 'buff-one', side: target.side, uid: targetMinion.uid }); }
      break;
    case 'stone-skin':
      if (targetMinion) { targetMinion.hp += card.amount; targetMinion.maxHp += card.amount; targetMinion.shield = true; events.push({ type: 'buff-one', side: target.side, uid: targetMinion.uid }); }
      break;
    case 'refresh-draw':
      if (targetMinion) targetMinion.canAttack = true;
      drawCards(state, side, 1, events);
      break;
    case 'siphon':
      if (targetMinion) { const dealt = damageMinion(state, target.side, targetMinion, card.amount, events); healHero(state, side, dealt, events); }
      break;
    case 'destroy-big':
      if (targetMinion) { targetMinion.hp = 0; targetMinion.shield = false; events.push({ type: 'hit', side: target.side, uid: targetMinion.uid, amount: 99 }); }
      break;
  }
  sweepDead(state, events);
  return events;
}

export function heroPower(state, side, target, events = []) {
  const s = state[side];
  s.ember -= s.hero.powerCost;
  s.powerUsed = true;
  events.push({ type: 'power', side, name: s.hero.power });
  logLine(state, `${s.hero.name.split(',')[0]} uses ${s.hero.power}.`);
  if (s.hero.id === 'sylva') healHero(state, side, 2, events);
  else if (s.hero.id === 'bram') { s.armor += 2; events.push({ type: 'armor', side, amount: 2 }); }
  else if (target?.kind === 'hero') damageHero(state, target.side, 1, events, s.hero.power);
  else if (target) {
    const m = findMinion(state, target.side, target.uid);
    if (m) damageMinion(state, target.side, m, 1, events);
  }
  sweepDead(state, events);
  return events;
}

export function powerNeedsTarget(hero) {
  return hero.id === 'pyra' || hero.id === 'warden';
}
