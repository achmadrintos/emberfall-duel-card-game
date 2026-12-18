// Emberfall Duel — controller. Title screen, hero and difficulty pick, the
// duel table itself (click or keys 1-8, E to end turn), Morvain's animated
// turns, help, and the victory / defeat screens with duel statistics.

import { CARDS, CARD_BY_ID, DIFFICULTIES, HEROES, KEYWORDS, OPPONENT } from './cards.js';
import {
  attack, attackTargets, canPlay, cardOf, findMinion, heroPower, legalSpellTargets,
  logLine, needsTarget, newDuel, playCard, powerNeedsTarget, startTurn, summon,
} from './engine.js';
import { takeFoeTurn } from './ai.js';
import { cardBack, cardFace, emberTrack, esc, heroPortrait, logPanel, minionToken } from './render.js';
import { burst, elementCentre, floatText, shake, startEmberField } from './effects.js';
import { isMuted, setMuted, sfx, startDrone } from './audio.js';
import { makeRng, seedFromUrl } from './rng.js';

const stage = document.getElementById('stage');
const app = document.getElementById('app');
const fx = document.getElementById('fx');
const bannerEl = document.getElementById('banner');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = seedFromUrl();
const rng = makeRng(seed);
startEmberField(document.getElementById('embers'), makeRng(seed + 77));

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

const ui = {
  screen: 'title',
  hero: HEROES[0],
  difficulty: DIFFICULTIES[1],
  state: null,
  busy: false,
  pending: null,        // { kind:'spell', handIndex } | { kind:'power' }
  attackerUid: null,
  hint: '',
  showHelp: false,
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function banner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.remove('hidden');
  bannerEl.style.animation = 'none';
  void bannerEl.offsetWidth;
  bannerEl.style.animation = '';
  setTimeout(() => bannerEl.classList.add('hidden'), 1500);
}

/* ---------------- title screen ---------------- */

function renderTitle() {
  ui.screen = 'title';
  const fan = ['cinder-dragon', 'briar-queen', 'veil-assassin'].map((id) => CARD_BY_ID[id]);
  app.innerHTML = `
  <section class="title-screen">
    <div class="title-left">
      <div class="eyebrow">Cards of the Ashen Court · a duel for one</div>
      <h1 class="game-title">EMBERFALL<br>DUEL</h1>
      <p class="subtitle">Outplay Morvain, the Ashen Warden — or join his ledger.</p>
      <p class="title-copy">Summon champions of six courts, bend ember to your will, and break
        Morvain's <strong>♥ life</strong> before he breaks yours. Guards hold the line, Venom
        fells giants, and every turn your ember grows. 40 original cards, three heroes,
        one very smug Warden.</p>
      <div class="hero-pick">
        ${HEROES.map((hero) => `
          <button class="hero-card ${ui.hero.id === hero.id ? 'picked' : ''}" data-hero-pick="${hero.id}"
            style="--hue:${hero.id === 'pyra' ? '#ff7a3c' : hero.id === 'sylva' ? '#63c74d' : '#d8a84e'};
                   --deep:${hero.id === 'pyra' ? '#7a1e08' : hero.id === 'sylva' ? '#1d4d1a' : '#5c3d10'}">
            <span class="face">${hero.glyph}</span>
            <h3>${esc(hero.name)}</h3>
            <p>${esc(hero.flavor)}</p>
            <p class="power-line">${esc(hero.power)} · ${hero.powerCost}♨ — ${esc(hero.powerText)}</p>
          </button>`).join('')}
      </div>
      <div class="diff-row"><span>Difficulty</span>
        ${DIFFICULTIES.map((d) => `<button class="diff-btn ${ui.difficulty.id === d.id ? 'picked' : ''}"
          data-diff="${d.id}">${d.name}</button>`).join('')}
        <span class="diff-note">${esc(ui.difficulty.note)}</span>
      </div>
      <div class="title-actions">
        <button class="btn big" data-action="start">⚔ &nbsp;Begin the Duel</button>
        <button class="btn ghost" data-action="help">How to play</button>
        <span class="keys-note">Mouse, or keys 1–8 · E end turn · H help · M mute</span>
      </div>
    </div>
    <div class="title-fan">
      <div class="fan-a">${cardFace(fan[0])}</div>
      <div class="fan-b">${cardFace(fan[1])}</div>
      <div class="fan-c">${cardFace(fan[2])}</div>
      <div class="versus-chip">☠ Morvain waits<br>♥ ${ui.difficulty.hp} life · Shade court</div>
    </div>
  </section>
  ${ui.showHelp ? helpHtml() : ''}`;
}

function helpHtml() {
  return `
  <div class="help-panel"><div class="help-card">
    <h2>How to duel at the Ashen Court</h2>
    <p>Reduce Morvain's <strong>♥ life</strong> to zero before he reduces yours. Each turn you
      gain an ember crystal (up to 10) and draw a card. Spend ember to summon champions and cast spells.</p>
    <ul>
      <li><strong>Click a glowing card</strong> in your hand to play it. Targeted spells then ask you to click a target.</li>
      <li><strong>Click a glowing champion</strong>, then click an enemy champion or Morvain himself to attack.
        Champions deal their ⚔ attack and take the defender's ⚔ back. New champions wait a turn unless Swift.</li>
      <li><strong>Guard</strong> champions must be attacked first. Armor ⛨ absorbs hero damage before life.</li>
      <li>Your <strong>hero power</strong> costs 2♨, once per turn. Empty deck? Fatigue bites harder each draw.</li>
      <li>Keys: <strong>1–8</strong> play a hand card, <strong>E</strong> end turn, <strong>Esc</strong> cancel, <strong>H</strong> help, <strong>M</strong> mute.</li>
    </ul>
    <h2 style="font-size:24px">Keywords</h2>
    <div class="kw-grid">
      ${Object.entries(KEYWORDS).map(([k, v]) => `<p><strong>${k}</strong> — ${esc(v)}</p>`).join('')}
    </div>
    <button class="btn" data-action="close-help">Back to the court</button>
  </div></div>`;
}

/* ---------------- duel table ---------------- */

function targetSet() {
  const state = ui.state;
  if (!state || state.over) return new Set();
  let targets = [];
  if (ui.pending?.kind === 'spell') {
    targets = legalSpellTargets(state, 'player', cardOf(state.player.hand[ui.pending.handIndex]));
  } else if (ui.pending?.kind === 'power') {
    targets = [
      ...state.player.board.map((m) => ({ kind: 'minion', side: 'player', uid: m.uid })),
      ...state.foe.board.map((m) => ({ kind: 'minion', side: 'foe', uid: m.uid })),
      { kind: 'hero', side: 'player' }, { kind: 'hero', side: 'foe' },
    ];
  } else if (ui.attackerUid != null) {
    targets = attackTargets(state, 'player');
  }
  return new Set(targets.map((t) => (t.kind === 'hero' ? `hero:${t.side}` : `minion:${t.uid}`)));
}

function boardRow(sideName, targets) {
  const state = ui.state;
  const side = state[sideName];
  const tokens = side.board.map((m) => minionToken(m, {
    targetable: targets.has(`minion:${m.uid}`),
    selected: ui.attackerUid === m.uid,
  })).join('');
  const empties = Array.from({ length: Math.max(0, 5 - side.board.length) },
    () => '<div class="empty-slot">♨</div>').join('');
  return `<div class="board-row">${tokens}${side.board.length ? '' : empties}</div>`;
}

function renderBattle() {
  ui.screen = 'battle';
  const state = ui.state;
  const targets = targetSet();
  const myTurn = state.active === 'player' && !ui.busy && !state.over;
  const hand = state.player.hand.map((id, index) => {
    const card = cardOf(id);
    const playable = myTurn && !canPlay(state, 'player', id);
    const mid = (state.player.hand.length - 1) / 2;
    const fan = `transform: rotate(${(index - mid) * 3.2}deg) translateY(${Math.abs(index - mid) * 7}px)`;
    return cardFace(card, { playable, selected: ui.pending?.handIndex === index, index, fan });
  }).join('');
  const powerReady = myTurn && !state.player.powerUsed && state.player.ember >= state.player.hero.powerCost;
  app.innerHTML = `
  <section class="table">
    <div class="top-row">
      ${heroPortrait(state.foe, 'foe', { targetable: targets.has('hero:foe') })}
      <div class="foe-hand" title="Morvain's hand">${state.foe.hand.map(() => cardBack(true)).join('')}</div>
    </div>
    ${boardRow('foe', targets)}
    <div class="divider"><span class="turn-chip">TURN ${state.turn} · ${state.over ? 'DUEL OVER' : state.active === 'player' ? 'YOUR MOVE' : 'MORVAIN MOVES'} · ${esc(state.difficulty.name).toUpperCase()}</span></div>
    ${boardRow('player', targets)}
    <div class="bottom-row">
      <div>
        ${heroPortrait(state.player, 'player', { targetable: targets.has('hero:player'), powerReady, isPlayer: true })}
        <div style="margin-top:7px">${emberTrack(state.player)}</div>
      </div>
      <div class="hand-row" style="flex:1">${hand || '<p class="hint">Your hand is empty — the court holds its breath.</p>'}</div>
      <div class="controls">
        <button class="btn" data-action="end-turn" ${myTurn ? '' : 'disabled'}>${ui.busy ? 'Morvain…' : 'End Turn ⏎'}</button>
        <button class="btn ghost" data-action="help">Help (H)</button>
        <button class="btn ghost" data-action="mute">${isMuted() ? 'Unmute (M)' : 'Mute (M)'}</button>
        <button class="btn ghost" data-action="concede">Concede</button>
      </div>
    </div>
    <div class="hint" style="position:absolute;left:18px;bottom:8px">${esc(ui.hint)}</div>
  </section>
  ${logPanel(state.log)}
  ${state.over ? endHtml() : ''}
  ${ui.showHelp ? helpHtml() : ''}`;
}

function endHtml() {
  const state = ui.state;
  const win = state.over === 'win';
  const p = state.player;
  const stars = win ? (p.hp >= 20 ? '★★★' : p.hp >= 10 ? '★★☆' : '★☆☆') : '☠';
  return `
  <div class="end-screen"><div class="end-panel ${win ? '' : 'lose'}">
    <div class="end-glyph">${win ? '♛' : '☠'}</div>
    <h2>${win ? 'VICTORY' : 'DEFEAT'}</h2>
    <p class="end-copy">${win
      ? `Morvain bows, ${stars} — the Ashen Court is yours, ${esc(p.hero.name.split(',')[0])}.`
      : 'Morvain closes his ledger. The court will remember this debt.'}</p>
    <div class="stat-grid">
      <div class="stat"><strong>${state.turn}</strong><span>Turns</span></div>
      <div class="stat"><strong>${p.damageDealt}</strong><span>Hero damage</span></div>
      <div class="stat"><strong>${p.summoned}</strong><span>Champions</span></div>
      <div class="stat"><strong>${p.biggestHit}</strong><span>Biggest hit</span></div>
      <div class="stat"><strong>${p.cardsPlayed}</strong><span>Cards played</span></div>
      <div class="stat"><strong>${Math.max(0, p.hp)} ♥</strong><span>Life left</span></div>
      <div class="stat"><strong>${esc(state.difficulty.name)}</strong><span>Difficulty</span></div>
      <div class="stat"><strong>#${seed}</strong><span>Duel seed</span></div>
    </div>
    <div class="end-actions">
      <button class="btn big" data-action="rematch">⚔ Rematch</button>
      <button class="btn ghost" data-action="title" style="font-size:17px;padding:13px 26px">Change hero</button>
    </div>
  </div></div>`;
}

/* ---------------- events, sound, floating numbers ---------------- */

function centreOf(selector, fallback) {
  const el = app.querySelector(selector);
  return el ? elementCentre(stage, el) : fallback;
}

async function showEvents(events, pace = 0) {
  renderBattle();
  for (const ev of events) {
    if (ev.type === 'draw' && ev.side === 'player') sfx.draw();
    if (ev.type === 'play') sfx.play();
    if (ev.type === 'summon') {
      sfx.summon();
      const c = centreOf(`[data-minion="${ev.uid}"]`, { x: 640, y: ev.side === 'player' ? 470 : 250 });
      burst(fx, c.x, c.y, ev.side === 'player' ? '#ffb35c' : '#e0568a', 12);
    }
    if (ev.type === 'attack') {
      sfx.attack();
      const el = app.querySelector(`[data-minion="${ev.uid}"]`);
      if (el) { el.style.setProperty('--lunge', ev.side === 'player' ? '-38px' : '38px'); el.classList.add('attacking'); }
    }
    if (ev.type === 'hit') {
      sfx.hit();
      const c = centreOf(`[data-minion="${ev.uid}"]`, { x: 640, y: ev.side === 'player' ? 470 : 250 });
      floatText(fx, c.x, c.y - 30, `-${ev.amount}`);
      burst(fx, c.x, c.y, '#ff7a3c', 10);
    }
    if (ev.type === 'hero-hit' && ev.amount > 0) {
      sfx.hit();
      const c = centreOf(`[data-hero="${ev.side}"]`, { x: 220, y: ev.side === 'player' ? 600 : 80 });
      floatText(fx, c.x, c.y - 34, ev.absorbed && !ev.dealt ? `⛨ -${ev.amount}` : `-${ev.amount}`);
      burst(fx, c.x, c.y, '#ff5a3c', 16);
      if (ev.side === 'player') shake(stage, ev.amount >= 5 ? 1.6 : 1);
    }
    if (ev.type === 'heal') {
      sfx.heal();
      const c = centreOf(`[data-hero="${ev.side}"]`, { x: 220, y: 600 });
      floatText(fx, c.x, c.y - 34, `+${ev.amount} ♥`, 'heal');
    }
    if (ev.type === 'armor') {
      const c = centreOf(`[data-hero="${ev.side}"]`, { x: 220, y: 600 });
      floatText(fx, c.x, c.y - 34, `⛨ +${ev.amount}`, 'info');
    }
    if (ev.type === 'shield-pop') { sfx.shield(); const c = centreOf(`[data-minion="${ev.uid}"]`, { x: 640, y: 360 }); floatText(fx, c.x, c.y - 34, '◈ BLOCKED', 'info'); }
    if (ev.type === 'freeze') { sfx.freeze(); const c = centreOf(`[data-minion="${ev.uid}"]`, { x: 640, y: 360 }); floatText(fx, c.x, c.y - 34, '❄ FROZEN', 'info'); }
    if (ev.type === 'death') sfx.death();
    if (ev.type === 'coin') { const c = centreOf('[data-hero="player"]', { x: 220, y: 600 }); floatText(fx, c.x, c.y - 40, '+1 ♨', 'info'); }
    if (ev.type === 'power') sfx.spell();
  }
  if (pace) await wait(pace);
  if (ui.state?.over && !ui.endAnnounced) {
    ui.endAnnounced = true;
    if (ui.state.over === 'win') { sfx.win(); banner('VICTORY'); } else { sfx.lose(); banner('DEFEAT'); }
    try {
      const wins = Number(localStorage.getItem('emberfall-wins') || 0);
      if (ui.state.over === 'win') localStorage.setItem('emberfall-wins', String(wins + 1));
    } catch { /* private mode: the court keeps no records */ }
    renderBattle();
  }
}

/* ---------------- player actions ---------------- */

function defaultHint() {
  const state = ui.state;
  if (state.over) return state.over === 'win' ? 'The court applauds. Rematch?' : 'Morvain collects. Rematch?';
  if (ui.pending) return 'Choose a glowing target — or press Esc to cancel.';
  if (ui.attackerUid != null) {
    const m = findMinion(state, 'player', ui.attackerUid);
    return `${m?.name || 'Champion'} is ready — click an enemy to attack.`;
  }
  const ready = state.player.board.some((m) => m.canAttack && m.atk > 0);
  return ready
    ? 'Click a glowing card to play it, or a glowing champion to attack. E ends your turn.'
    : 'Click a glowing card to play it. Your ember refills and grows each turn.';
}

async function refresh(events = []) {
  ui.hint = defaultHint();
  await showEvents(events);
}

async function playHandCard(index) {
  const state = ui.state;
  if (!state || ui.busy || state.over || state.active !== 'player') return;
  const cardId = state.player.hand[index];
  if (!cardId) return;
  const problem = canPlay(state, 'player', cardId);
  if (problem) { sfx.error(); ui.hint = `${cardOf(cardId).name}: ${problem}`; renderBattle(); return; }
  const card = cardOf(cardId);
  ui.attackerUid = null;
  if (needsTarget(card)) {
    if (!legalSpellTargets(state, 'player', card).length) {
      sfx.error(); ui.hint = `${card.name} has no legal target right now.`; renderBattle(); return;
    }
    ui.pending = { kind: 'spell', handIndex: index };
    ui.hint = `Choose a target for ${card.name}.`;
    sfx.draw(); renderBattle(); return;
  }
  ui.pending = null;
  await refresh(playCard(state, 'player', index, null, []));
}

async function resolveTarget(target) {
  const state = ui.state;
  if (ui.pending?.kind === 'spell') {
    const { handIndex } = ui.pending;
    ui.pending = null;
    await refresh(playCard(state, 'player', handIndex, target, []));
  } else if (ui.pending?.kind === 'power') {
    ui.pending = null;
    await refresh(heroPower(state, 'player', target, []));
  } else if (ui.attackerUid != null) {
    const uid = ui.attackerUid;
    ui.attackerUid = null;
    await refresh(attack(state, 'player', uid, target, []));
  }
}

async function endTurn() {
  const state = ui.state;
  if (!state || ui.busy || state.over || state.active !== 'player') return;
  ui.pending = null; ui.attackerUid = null; ui.busy = true;
  ui.hint = 'Morvain considers his ledger…';
  const events = startTurn(state, 'foe', []);
  banner('MORVAIN MOVES');
  sfx.turn();
  await showEvents(events, 420);
  if (!state.over) await takeFoeTurn(state, (evs) => showEvents(evs, 260), 620);
  ui.busy = false;
  if (!state.over) {
    const drawEvents = startTurn(state, 'player', []);
    banner('YOUR TURN');
    sfx.turn();
    await refresh(drawEvents);
  } else {
    await refresh([]);
  }
}

function startDuel() {
  ui.state = newDuel({ hero: ui.hero, opponent: OPPONENT, difficulty: ui.difficulty, rng });
  ui.busy = false; ui.pending = null; ui.attackerUid = null; ui.endAnnounced = false;
  startDrone();
  const events = startTurn(ui.state, 'player', []);
  logLine(ui.state, `${ui.hero.name} enters the Ashen Court. Morvain smiles.`);
  ui.hint = 'Click a glowing card to play it. Champions wait a turn unless Swift.';
  banner('THE DUEL BEGINS');
  showEvents(events);
}

/* ---------------- input ---------------- */

app.addEventListener('click', async (event) => {
  const pick = event.target.closest('[data-hero-pick]');
  if (pick) { ui.hero = HEROES.find((h) => h.id === pick.dataset.heroPick); sfx.draw(); renderTitle(); return; }
  const diff = event.target.closest('[data-diff]');
  if (diff) { ui.difficulty = DIFFICULTIES.find((d) => d.id === diff.dataset.diff); sfx.draw(); renderTitle(); return; }
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === 'start' || action === 'rematch') startDuel();
    if (action === 'title') { ui.state = null; renderTitle(); }
    if (action === 'help') { ui.showHelp = true; ui.screen === 'title' ? renderTitle() : renderBattle(); }
    if (action === 'close-help') { ui.showHelp = false; ui.screen === 'title' ? renderTitle() : renderBattle(); }
    if (action === 'mute') { setMuted(!isMuted()); if (ui.screen === 'battle') renderBattle(); }
    if (action === 'end-turn') endTurn();
    if (action === 'concede' && ui.state && !ui.state.over) {
      ui.state.over = 'lose';
      logLine(ui.state, 'You concede the duel. Morvain bows, almost kindly.');
      await refresh([]);
    }
    return;
  }
  if (ui.screen !== 'battle' || ui.busy || ui.state.over || ui.state.active !== 'player') return;
  const powerEl = event.target.closest('[data-power="player"]');
  if (powerEl && !powerEl.disabled) {
    ui.attackerUid = null;
    if (powerNeedsTarget(ui.state.player.hero)) {
      ui.pending = { kind: 'power' };
      ui.hint = `Choose a target for ${ui.state.player.hero.power}.`;
      renderBattle();
    } else {
      await refresh(heroPower(ui.state, 'player', null, []));
    }
    return;
  }
  const targets = targetSet();
  const minionEl = event.target.closest('[data-minion]');
  if (minionEl) {
    const uid = Number(minionEl.dataset.minion);
    if (targets.has(`minion:${uid}`)) {
      const side = findMinion(ui.state, 'player', uid) ? 'player' : 'foe';
      await resolveTarget({ kind: 'minion', side, uid });
      return;
    }
    const mine = findMinion(ui.state, 'player', uid);
    if (mine && mine.canAttack && mine.atk > 0) {
      ui.pending = null;
      ui.attackerUid = ui.attackerUid === uid ? null : uid;
      sfx.draw();
      ui.hint = defaultHint();
      renderBattle();
    } else if (mine) {
      sfx.error();
      ui.hint = mine.frozen ? `${mine.name} is frozen and misses this attack.`
        : `${mine.name} cannot attack yet — champions wait a turn unless Swift.`;
      renderBattle();
    }
    return;
  }
  const heroEl = event.target.closest('[data-hero]');
  if (heroEl && targets.has(`hero:${heroEl.dataset.hero}`)) {
    await resolveTarget({ kind: 'hero', side: heroEl.dataset.hero });
    return;
  }
  const cardEl = event.target.closest('[data-hand]');
  if (cardEl && cardEl.dataset.hand !== '-1') await playHandCard(Number(cardEl.dataset.hand));
});

addEventListener('keydown', async (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); if (ui.screen === 'battle') renderBattle(); return; }
  if (key === 'h') {
    ui.showHelp = !ui.showHelp;
    ui.screen === 'title' ? renderTitle() : renderBattle();
    return;
  }
  if (ui.screen === 'title' && (key === 'enter' || key === ' ')) { startDuel(); return; }
  if (ui.screen !== 'battle') return;
  if (key === 'escape') { ui.pending = null; ui.attackerUid = null; ui.showHelp = false; ui.hint = defaultHint(); renderBattle(); }
  if (key === 'e') endTurn();
  const index = Number.parseInt(key, 10) - 1;
  if (index >= 0 && index < 8) await playHandCard(index);
});

/* ---------------- screenshot tableaus ----------------
   ?shot=table|title|victory|defeat deals a fixed, readable moment of the
   duel through the same rules code, so screenshots are real renders. */

function tableau(over = null) {
  ui.hero = HEROES[0];
  ui.difficulty = DIFFICULTIES[1];
  const state = newDuel({ hero: ui.hero, opponent: OPPONENT, difficulty: ui.difficulty, rng: makeRng(7) });
  ui.state = state;
  state.turn = 8;
  state.active = 'player';
  Object.assign(state.player, { hp: 24, armor: 3, ember: 7, emberMax: 8, cardsPlayed: 9, summoned: 6, damageDealt: 12, biggestHit: 5 });
  Object.assign(state.foe, { hp: over === 'win' ? 0 : 18, ember: 0, emberMax: 8, cardsPlayed: 10, summoned: 7 });
  state.player.deck = state.player.deck.slice(0, 17);
  state.foe.deck = state.foe.deck.slice(0, 16);
  state.player.hand = ['ember-bolt', 'briar-queen', 'wild-growth', 'healing-rain', 'cinder-dragon'];
  state.foe.hand = ['veil-assassin', 'soul-siphon', 'ember-coin', 'grave-binder'];
  const ev = [];
  for (const id of ['forge-knight', 'elder-oak', 'thunder-roc', 'grove-mender']) summon(state, 'player', id, ev);
  for (const id of ['reef-warden', 'dusk-vampire', 'veil-assassin', 'magma-brute', 'grave-binder']) summon(state, 'foe', id, ev);
  const hurt = (side, name, hp) => { const m = state[side].board.find((x) => x.name === name); if (m) m.hp = hp; };
  hurt('player', 'Elder Oakheart', 6);
  hurt('foe', 'Magma Brute', 2);
  hurt('foe', 'Reef Warden', 4);
  for (const m of state.player.board) m.canAttack = m.name !== 'Grove Mender';
  for (const m of state.foe.board) m.canAttack = false;
  state.log = [
    '— Turn 8: your move (8 ember) —',
    'Morvain summons Grave Binder (4/6).',
    'Dusk Vampire strikes Pyra for 4. Drain heals Morvain.',
    'You summon Thunder Roc (5/5). Swift!',
    'Forge Knight\'s Shield is still unbroken.',
    'Elder Oakheart holds the line at 6 life.',
  ];
  if (over) {
    state.over = over;
    if (over === 'lose') state.player.hp = 0;
    ui.endAnnounced = true;
    ui.hint = over === 'win' ? 'The court applauds. Rematch?' : 'Morvain collects. Rematch?';
  } else {
    ui.pending = { kind: 'spell', handIndex: 0 };
    ui.hint = 'Choose a target for Ember Bolt — 3 damage to any target. Esc cancels.';
  }
  renderBattle();
}

if (shot === 'title') renderTitle();
else if (shot === 'table') tableau();
else if (shot === 'victory') tableau('win');
else if (shot === 'defeat') tableau('lose');
else renderTitle();

// A quiet handle for automated play-testing in a browser console.
window.emberfall = { ui, startDuel, CARDS };
