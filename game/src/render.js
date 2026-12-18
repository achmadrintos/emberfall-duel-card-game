// How the court looks: card faces, board champions, hero portraits and the
// ember track. Pure HTML strings — main.js wires the clicks and keys.

import { COURTS, KEYWORDS } from './cards.js';

export const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function courtVars(court) {
  const c = COURTS[court];
  return `--hue:${c.hue};--deep:${c.deep};--soft:${c.soft}`;
}

const KEY_ICON = { Guard: '⛨', Swift: '➤', Shield: '◈', Venom: '☠', Drain: '♥', Surge: '✺', Ashes: '♨', Frozen: '❄' };

export function keywordChips(keys) {
  return keys.map((k) => `<span class="kw" title="${esc(KEYWORDS[k] || '')}">${KEY_ICON[k] || '•'} ${k}</span>`).join('');
}

// A full card face, as it sits in hand and on the title screen.
export function cardFace(card, { playable = false, selected = false, index = -1, fan = '' } = {}) {
  const court = COURTS[card.court];
  const stats = card.kind === 'champion'
    ? `<span class="badge atk" title="Attack">⚔ ${card.atk}</span><span class="badge hp" title="Life">♥ ${card.hp}</span>`
    : `<span class="badge spell-badge">✦ SPELL</span>`;
  return `
  <article class="card ${card.kind} ${playable ? 'playable' : ''} ${selected ? 'selected' : ''}"
    style="${courtVars(card.court)};${fan}" data-hand="${index}" data-card="${card.id}"
    role="button" aria-label="${esc(card.name)}, cost ${card.cost}">
    <header><span class="cost" title="Ember cost">${card.cost}</span>
      <span class="card-name">${esc(card.name)}</span>
      <span class="court-glyph" title="${court.name} court">${court.glyph}</span></header>
    <div class="art shape-${card.shape}"><span class="art-glyph">${card.art}</span><span class="art-ring"></span></div>
    <div class="type-line">${court.name} ${card.kind === 'champion' ? 'Champion' : 'Spell'}</div>
    <p class="card-text">${esc(card.text)}</p>
    <footer>${stats}</footer>
  </article>`;
}

export function cardBack(small = false) {
  return `<div class="card-back ${small ? 'small' : ''}"><span>♨</span></div>`;
}

// A champion standing on the board.
export function minionToken(m, { targetable = false, selected = false } = {}) {
  const court = COURTS[m.court];
  const hurt = m.hp < m.maxHp;
  const state = [
    m.canAttack && m.atk > 0 ? 'ready' : '',
    m.frozen ? 'frozen' : '',
    m.shield ? 'shielded' : '',
    targetable ? 'targetable' : '',
    selected ? 'selected' : '',
  ].join(' ');
  return `
  <article class="minion ${state}" style="${courtVars(m.court)}" data-minion="${m.uid}"
    role="button" aria-label="${esc(m.name)}, ${m.atk} attack, ${m.hp} life">
    <div class="minion-art shape-${m.shape}"><span>${m.art}</span>
      ${m.shield ? '<span class="shield-ring" title="Shield">◈</span>' : ''}
      ${m.frozen ? '<span class="frozen-tag">❄ FROZEN</span>' : ''}
    </div>
    <div class="minion-name">${esc(m.name)}</div>
    <div class="minion-kw">${m.keys.map((k) => `<span title="${esc(k)}: ${esc(KEYWORDS[k] || '')}">${KEY_ICON[k] || ''}${k}</span>`).join('')}</div>
    <span class="badge atk">⚔ ${m.atk}</span>
    <span class="badge hp ${hurt ? 'hurt' : ''}">♥ ${m.hp}</span>
    <span class="minion-court" title="${court.name}">${court.glyph}</span>
  </article>`;
}

export function heroPortrait(side, sideName, { targetable = false, powerReady = false, isPlayer = false } = {}) {
  const hero = side.hero;
  const court = COURTS[hero.court];
  return `
  <div class="hero ${targetable ? 'targetable' : ''} ${side.hp <= 8 ? 'in-danger' : ''}"
    style="${courtVars(hero.court)}" data-hero="${sideName}" role="button"
    aria-label="${esc(hero.name)}, ${side.hp} life">
    <div class="hero-face"><span>${hero.glyph}</span></div>
    <div class="hero-meta">
      <div class="hero-name">${esc(hero.name)}</div>
      <div class="hero-sub">${court.name} court · deck ${side.deck.length} · hand ${side.hand.length}</div>
      <div class="hero-stats">
        <span class="badge hp big">♥ ${side.hp}</span>
        ${side.armor > 0 ? `<span class="badge armor big">⛨ ${side.armor}</span>` : ''}
        <button class="power ${powerReady ? 'ready' : ''}" data-power="${sideName}"
          title="${esc(hero.power)} (${hero.powerCost} ember): ${esc(hero.powerText)}"
          ${isPlayer && powerReady ? '' : 'disabled'}>
          ${hero.glyph} ${esc(hero.power)} · ${hero.powerCost}♨
        </button>
      </div>
    </div>
  </div>`;
}

export function emberTrack(side) {
  let gems = '';
  for (let i = 0; i < 10; i++) {
    gems += `<span class="ember-gem ${i < side.ember ? 'lit' : i < side.emberMax ? 'spent' : 'locked'}">♨</span>`;
  }
  return `<div class="ember-track" title="Ember: ${side.ember} of ${side.emberMax}">${gems}
    <strong>${side.ember}/${side.emberMax}</strong></div>`;
}

export function logPanel(lines) {
  const shown = lines.slice(-9);
  return `<aside class="log"><h3>Court Record</h3>${shown.map((l) => `<p>${esc(l)}</p>`).join('')}</aside>`;
}
