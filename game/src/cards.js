// The card pool of Emberfall Duel: six courts (elements), their champions,
// spells, heroes and the keyword glossary the table shows on hover.

export const COURTS = {
  ember: { name: 'Ember', glyph: '♨', hue: '#ff7a3c', deep: '#7a1e08', soft: '#ffd9a8' },
  tide:  { name: 'Tide',  glyph: '≋', hue: '#38b6d8', deep: '#0a3d5c', soft: '#bdeffc' },
  grove: { name: 'Grove', glyph: '❦', hue: '#63c74d', deep: '#1d4d1a', soft: '#d8f7c4' },
  storm: { name: 'Storm', glyph: 'ϟ', hue: '#b78cff', deep: '#38205e', soft: '#e7dbff' },
  stone: { name: 'Stone', glyph: '◆', hue: '#d8a84e', deep: '#5c3d10', soft: '#ffe9bd' },
  shade: { name: 'Shade', glyph: '☾', hue: '#e0568a', deep: '#4d1030', soft: '#ffd3e4' },
};

export const KEYWORDS = {
  Guard:  'Enemies must attack this champion first.',
  Swift:  'Can attack the turn it is summoned.',
  Shield: 'Blocks the first damage it would take.',
  Venom:  'Destroys any champion it damages.',
  Drain:  'Damage it deals also heals its hero.',
  Surge:  'An effect that fires when summoned.',
  Ashes:  'An effect that fires when it falls.',
  Frozen: 'Misses its next attack.',
};

// art: a sigil drawn large on the card face; shape picks the silhouette behind it.
const M = (id, name, court, cost, atk, hp, art, shape, keys, text, surge, ashes) =>
  ({ id, name, court, cost, atk, hp, art, shape, keys: keys || [], text: text || '', surge, ashes, kind: 'champion' });
const S = (id, name, court, cost, art, text, spell, amount) =>
  ({ id, name, court, cost, art, shape: 'spell', keys: [], text, spell, amount, kind: 'spell' });

export const CARDS = [
  // Ember — burn and aggression
  M('cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, '♨', 'imp', ['Swift'], 'Swift. A spark with opinions.'),
  M('ash-hound', 'Ash Hound', 'ember', 2, 3, 2, '♞', 'beast', [], 'It fetches. Mostly fire.'),
  M('forge-knight', 'Forge Knight', 'ember', 3, 3, 4, '♜', 'knight', ['Shield'], 'Shield. Tempered twice, sworn once.'),
  M('magma-brute', 'Magma Brute', 'ember', 4, 5, 4, '♟', 'brute', [], 'The floor disagrees with him.'),
  M('pyre-dancer', 'Pyre Dancer', 'ember', 4, 4, 4, '♛', 'dancer', ['Surge'], 'Surge: deal 2 damage to a random enemy.', { type: 'ping', amount: 2 }),
  M('cinder-dragon', 'Cinder Dragon', 'ember', 8, 8, 8, '♚', 'dragon', ['Surge'], 'Surge: deal 3 damage to all enemies.', { type: 'aoe-enemy', amount: 3 }),
  S('ember-bolt', 'Ember Bolt', 'ember', 2, 'ϟ', 'Deal 3 damage to any target.', 'damage', 3),
  S('falling-ash', 'Falling Ash', 'ember', 5, '✺', 'Deal 3 damage to all enemy champions.', 'aoe', 3),

  // Tide — control and draw
  M('mist-sprite', 'Mist Sprite', 'tide', 1, 1, 3, '≋', 'sprite', ['Surge'], 'Surge: draw a card.', { type: 'draw', amount: 1 }),
  M('reef-warden', 'Reef Warden', 'tide', 3, 2, 6, '♜', 'knight', ['Guard'], 'Guard. The reef remembers every ship.'),
  M('tidecaller', 'Tidecaller', 'tide', 4, 3, 5, '♝', 'mage', ['Surge'], 'Surge: freeze a random enemy champion.', { type: 'freeze-random' }),
  M('abyss-leviathan', 'Abyss Leviathan', 'tide', 9, 9, 10, '♚', 'dragon', ['Guard'], 'Guard. Below the maps, it waits.'),
  S('undertow', 'Undertow', 'tide', 3, '↺', 'Freeze an enemy champion and draw a card.', 'freeze-draw', 0),
  S('deep-insight', 'Deep Insight', 'tide', 3, '◉', 'Draw 2 cards.', 'draw', 2),
  S('healing-rain', 'Healing Rain', 'tide', 2, '☂', 'Restore 6 life to your hero.', 'heal-hero', 6),

  // Grove — growth and healing
  M('seedling', 'Brave Seedling', 'grove', 1, 1, 2, '❦', 'sprite', ['Ashes'], 'Ashes: draw a card.', null, { type: 'draw', amount: 1 }),
  M('thornback', 'Thornback', 'grove', 2, 2, 4, '♟', 'beast', ['Guard'], 'Guard. Hug at your own risk.'),
  M('grove-mender', 'Grove Mender', 'grove', 3, 2, 4, '✿', 'dancer', ['Surge'], 'Surge: restore 4 life to your hero.', { type: 'heal', amount: 4 }),
  M('elder-oak', 'Elder Oakheart', 'grove', 6, 5, 9, '♜', 'brute', ['Guard', 'Drain'], 'Guard, Drain. Older than the court.'),
  M('briar-queen', 'Briar Queen', 'grove', 7, 6, 7, '♛', 'dancer', ['Surge'], 'Surge: give your champions +1/+1.', { type: 'buff-all', amount: 1 }),
  S('wild-growth', 'Wild Growth', 'grove', 2, '↑', 'Give a champion +2/+3.', 'buff', 0),
  S('verdant-surge', 'Verdant Surge', 'grove', 4, '✿', 'Restore 5 life. Draw a card.', 'heal-draw', 5),

  // Storm — tempo and reach
  M('spark-runner', 'Spark Runner', 'storm', 2, 3, 2, 'ϟ', 'imp', ['Swift'], 'Swift. Gone before the thunder.'),
  M('gale-archer', 'Gale Archer', 'storm', 3, 4, 3, '➶', 'mage', ['Surge'], 'Surge: deal 1 damage to a random enemy.', { type: 'ping', amount: 1 }),
  M('thunder-roc', 'Thunder Roc', 'storm', 5, 5, 5, '♞', 'beast', ['Swift'], 'Swift. The sky, arriving early.'),
  M('storm-sovereign', 'Storm Sovereign', 'storm', 8, 7, 8, '♚', 'dragon', ['Shield', 'Swift'], 'Shield, Swift. Crown of the ninth cloud.'),
  S('chain-spark', 'Chain Spark', 'storm', 3, 'ϟ', 'Deal 2 damage to a target and 1 to its neighbours.', 'chain', 2),
  S('second-wind', 'Second Wind', 'storm', 1, '↟', 'A champion can attack again. Draw a card.', 'refresh-draw', 0),

  // Stone — walls and armor
  M('pebble-golem', 'Pebble Golem', 'stone', 2, 1, 5, '◆', 'brute', ['Guard'], 'Guard. Small. Immovable. Proud.'),
  M('rune-smith', 'Rune Smith', 'stone', 3, 3, 4, '⚒', 'knight', ['Surge'], 'Surge: gain 4 armor.', { type: 'armor', amount: 4 }),
  M('bastion-titan', 'Bastion Titan', 'stone', 7, 6, 10, '♜', 'brute', ['Guard', 'Shield'], 'Guard, Shield. A wall that walks.'),
  M('gem-hoarder', 'Gem Hoarder', 'stone', 4, 4, 5, '◇', 'imp', ['Ashes'], 'Ashes: gain 3 armor.', null, { type: 'armor', amount: 3 }),
  S('stone-skin', 'Stone Skin', 'stone', 2, '⬢', 'Give a champion +0/+4 and Shield.', 'stone-skin', 4),
  S('quake', 'Court Quake', 'stone', 6, '≋', 'Deal 4 damage to ALL champions.', 'quake', 4),

  // Shade — venom and drain
  M('veil-assassin', 'Veil Assassin', 'shade', 3, 2, 3, '☾', 'imp', ['Venom', 'Swift'], 'Venom, Swift. You saw nothing.'),
  M('dusk-vampire', 'Dusk Vampire', 'shade', 4, 4, 4, '♝', 'dancer', ['Drain'], 'Drain. Polite. Thirsty.'),
  M('grave-binder', 'Grave Binder', 'shade', 5, 4, 6, '☠', 'mage', ['Ashes'], 'Ashes: deal 3 damage to the enemy hero.', null, { type: 'hero-ping', amount: 3 }),
  M('nightmare-courtier', 'Nightmare Courtier', 'shade', 6, 6, 6, '♛', 'knight', ['Drain', 'Shield'], 'Drain, Shield. Bows. Then bites.'),
  S('soul-siphon', 'Soul Siphon', 'shade', 3, '☾', 'Deal 3 damage to a champion. Heal that much.', 'siphon', 3),
  S('final-curtain', 'Final Curtain', 'shade', 5, '✂', 'Destroy a champion with 5 or more attack.', 'destroy-big', 5),

  // Neutral court cards every deck may hold
  M('court-jester', 'Court Jester', 'stone', 2, 2, 3, '♠', 'imp', ['Surge'], 'Surge: draw a card. The court laughs.', { type: 'draw', amount: 1 }),
  M('banner-bearer', 'Banner Bearer', 'grove', 3, 2, 5, '⚑', 'knight', ['Guard'], 'Guard. The banner never falls first.'),
  M('wandering-blade', 'Wandering Blade', 'storm', 4, 5, 3, '⚔', 'knight', ['Swift'], 'Swift. No court, no master.'),
  S('ember-coin', 'Ember Coin', 'ember', 0, '◉', 'Gain 1 ember this turn.', 'coin', 1),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const HEROES = [
  {
    id: 'pyra', name: 'Pyra, Ember Queen', court: 'ember', glyph: '♛',
    power: 'Ember Kiss', powerCost: 2, powerText: 'Deal 1 damage to any target.',
    flavor: 'Rules the Ashen Court by candlelight and threat.',
  },
  {
    id: 'sylva', name: 'Sylva, Grove Warden', court: 'grove', glyph: '❦',
    power: 'Mend', powerCost: 2, powerText: 'Restore 2 life to your hero.',
    flavor: 'Every root in the court answers to her.',
  },
  {
    id: 'bram', name: 'Bram, Stone Castellan', court: 'stone', glyph: '♜',
    power: 'Raise the Wall', powerCost: 2, powerText: 'Gain 2 armor.',
    flavor: 'Has never lost a gate. Or a argument about gates.',
  },
];

export const OPPONENT = {
  id: 'warden', name: 'Morvain, the Ashen Warden', court: 'shade', glyph: '☠',
  power: 'Grave Chill', powerCost: 2, powerText: 'Deal 1 damage to any target.',
  flavor: 'He collects the court’s debts in person.',
};

export const DIFFICULTIES = [
  { id: 'squire', name: 'Squire', hp: 24, note: 'Morvain toys with you. Learn the ropes.' },
  { id: 'knight', name: 'Knight', hp: 30, note: 'A fair duel at the Ashen Court.' },
  { id: 'warlord', name: 'Warlord', hp: 34, note: 'Morvain holds nothing back. Extra card, sharper trades.' },
];

// A 30-card deck: the hero's court first, then the rival courts that pair with it.
export function buildDeck(hero, rng) {
  const own = CARDS.filter((c) => c.court === hero.court && c.id !== 'ember-coin');
  const others = CARDS.filter((c) => c.court !== hero.court && c.id !== 'ember-coin');
  const deck = [];
  for (const card of own) { deck.push(card.id); if (card.cost <= 5) deck.push(card.id); }
  const pool = rng.shuffle(others.slice());
  let i = 0;
  while (deck.length < 30) { deck.push(pool[i % pool.length].id); i++; }
  return rng.shuffle(deck.slice(0, 30));
}

export function buildOpponentDeck(rng) {
  const dark = CARDS.filter((c) => ['shade', 'ember', 'storm'].includes(c.court) && c.id !== 'ember-coin');
  const deck = [];
  for (const card of dark) { deck.push(card.id); if (card.cost <= 4) deck.push(card.id); }
  return rng.shuffle(deck.slice(0, 30));
}
