// Morvain's brain: a greedy courtier who checks for lethal first, trades
// into Guards and Venom carefully, spends ember on the biggest play that
// fits, and — on Squire — occasionally admires his own cards instead.

import {
  attack, attackTargets, canPlay, cardOf, findMinion, heroPower,
  legalSpellTargets, needsTarget, playCard, powerNeedsTarget,
} from './engine.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function minionValue(m) {
  let v = m.atk * 1.6 + m.hp;
  if (m.keys.includes('Guard')) v += 2;
  if (m.keys.includes('Venom')) v += 3;
  if (m.keys.includes('Drain')) v += 2;
  if (m.shield) v += 2.5;
  if (m.frozen) v -= 2;
  return v;
}

function boardScore(state) {
  const mine = state.foe.board.reduce((sum, m) => sum + minionValue(m), 0);
  const theirs = state.player.board.reduce((sum, m) => sum + minionValue(m), 0);
  return mine - theirs + (state.foe.hp - state.player.hp) * 0.35 + state.foe.armor * 0.5;
}

function lethalAvailable(state) {
  const guards = state.player.board.some((m) => m.keys.includes('Guard'));
  if (guards) return false;
  const reach = state.foe.board.filter((m) => m.canAttack).reduce((sum, m) => sum + m.atk, 0);
  const burn = state.foe.hand
    .map(cardOf)
    .filter((c) => c.spell === 'damage' && c.cost <= state.foe.ember)
    .reduce((sum, c) => sum + c.amount, 0);
  return reach + burn >= state.player.hp + state.player.armor;
}

function bestSpellTarget(state, card) {
  const targets = legalSpellTargets(state, 'foe', card);
  if (!targets.length) return null;
  if (card.spell === 'damage' || card.spell === 'chain') {
    if (state.player.hp + state.player.armor <= card.amount) return { kind: 'hero', side: 'player' };
    const kills = targets.filter((t) => t.kind === 'minion' && t.side === 'player'
      && findMinion(state, 'player', t.uid).hp <= card.amount && !findMinion(state, 'player', t.uid).shield);
    if (kills.length) return kills.sort((a, b) => minionValue(findMinion(state, 'player', b.uid)) - minionValue(findMinion(state, 'player', a.uid)))[0];
    const big = state.player.board.slice().sort((a, b) => minionValue(b) - minionValue(a))[0];
    return big ? { kind: 'minion', side: 'player', uid: big.uid } : { kind: 'hero', side: 'player' };
  }
  if (card.spell === 'destroy-big' || card.spell === 'siphon' || card.spell === 'freeze-draw') {
    const enemy = targets.filter((t) => t.side === 'player');
    if (!enemy.length) return null;
    return enemy.sort((a, b) => minionValue(findMinion(state, 'player', b.uid)) - minionValue(findMinion(state, 'player', a.uid)))[0];
  }
  if (card.spell === 'buff' || card.spell === 'stone-skin' || card.spell === 'refresh-draw') {
    if (!state.foe.board.length) return null;
    const best = state.foe.board.slice().sort((a, b) => b.atk - a.atk)[0];
    return { kind: 'minion', side: 'foe', uid: best.uid };
  }
  return targets[0];
}

function shouldCast(state, card) {
  if (card.spell === 'aoe' || card.spell === 'quake') {
    const enemyValue = state.player.board.reduce((s, m) => s + Math.min(m.hp, card.amount), 0);
    const ownLoss = card.spell === 'quake' ? state.foe.board.reduce((s, m) => s + Math.min(m.hp, card.amount), 0) : 0;
    return state.player.board.length >= 2 && enemyValue - ownLoss >= 5;
  }
  if (card.spell === 'heal-hero' || card.spell === 'heal-draw') return state.foe.hp <= state.foe.maxHp - 5;
  if (card.spell === 'destroy-big') return state.player.board.some((m) => m.atk >= card.amount);
  return true;
}

// One full Morvain turn. `show(events)` renders and animates each step.
export async function takeFoeTurn(state, show, pace = 650) {
  const difficulty = state.difficulty.id;
  const blunder = () => difficulty === 'squire' && state.rng.next() < 0.3;

  // 1. Play cards, biggest first, while ember lasts.
  let guard = 0;
  while (!state.over && guard++ < 12) {
    const playable = state.foe.hand
      .map((id, index) => ({ id, index, card: cardOf(id) }))
      .filter(({ id }) => !canPlay(state, 'foe', id))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!playable.length) break;
    const choice = blunder() ? playable[playable.length - 1] : playable[0];
    if (choice.card.kind === 'spell' && !shouldCast(state, choice.card)) {
      // Hold the spell; try the next card down instead.
      const otherChoice = playable.find((p) => p !== choice && (p.card.kind === 'champion' || shouldCast(state, p.card)));
      if (!otherChoice) break;
      await castOrSummon(state, otherChoice, show, pace);
      continue;
    }
    await castOrSummon(state, choice, show, pace);
  }

  // 2. Hero power if ember remains.
  if (!state.over && !state.foe.powerUsed && state.foe.ember >= state.foe.hero.powerCost) {
    let target = null;
    if (powerNeedsTarget(state.foe.hero)) {
      const wounded = state.player.board.find((m) => m.hp === 1 && !m.shield);
      target = wounded ? { kind: 'minion', side: 'player', uid: wounded.uid } : { kind: 'hero', side: 'player' };
    }
    const events = heroPower(state, 'foe', target, []);
    await show(events); await wait(pace);
  }

  // 3. Attacks: lethal to the face, else favourable trades, else face.
  guard = 0;
  while (!state.over && guard++ < 10) {
    const ready = state.foe.board.filter((m) => m.canAttack && m.atk > 0);
    if (!ready.length) break;
    const attacker = ready.sort((a, b) => b.atk - a.atk)[0];
    const targets = attackTargets(state, 'foe');
    let target = null;
    if (lethalAvailable(state) || blunder()) {
      target = targets.find((t) => t.kind === 'hero') || targets[0];
    } else {
      const trades = targets
        .filter((t) => t.kind === 'minion')
        .map((t) => ({ t, defender: findMinion(state, 'player', t.uid) }))
        .map(({ t, defender }) => ({
          t,
          gain: (defender.hp <= attacker.atk || attacker.keys.includes('Venom') ? minionValue(defender) : attacker.atk * 0.7)
            - (defender.atk >= attacker.hp || defender.keys.includes('Venom') ? minionValue(attacker) : defender.atk * 0.5),
        }))
        .sort((a, b) => b.gain - a.gain);
      const face = targets.find((t) => t.kind === 'hero');
      if (trades.length && (trades[0].gain > 1.5 || !face)) target = trades[0].t;
      else if (face) target = face;
      else target = trades[0]?.t || targets[0];
    }
    if (!target) break;
    const events = attack(state, 'foe', attacker.uid, target, []);
    await show(events); await wait(pace);
    if (boardScore(state) < -999) break; // unreachable; keeps the scorer honest
  }
}

async function castOrSummon(state, choice, show, pace) {
  const { card, index } = choice;
  let target = null;
  if (needsTarget(card)) {
    target = bestSpellTarget(state, card);
    if (!target) {
      // Nothing worth targeting: spend the ember elsewhere by discarding the plan.
      state.foe.hand.push(state.foe.hand.splice(index, 1)[0]);
      return;
    }
  }
  const events = playCard(state, 'foe', index, target, []);
  await show(events);
  await wait(pace);
}
