# emberfall-duel-card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/achmadrintos/emberfall-duel-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/achmadrintos/emberfall-duel-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Emberfall Duel — an original card battler at the Ashen Court. Pick one of three heroes (Ember Queen, Grove Warden, Stone Castellan), summon champions of six courts from a 40-card pool with Guard, Swift, Shield, Venom, Drain, Surge and Ashes keywords, cast targeted spells, spend growing ember, and outplay Morvain the Ashen Warden across three difficulties. Animated table, synthesized WebAudio sound, battle log, seeded duels, keyboard and mouse play — static files, fully offline, no libraries.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / rebuild the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots live in `screenshots/` (table, title, victory, defeat); `shots.json` lists the `?shot=` tableaus they were rendered from. Source is split by job under `game/src/`: `cards.js` (pool, heroes, decks), `engine.js` (rules), `ai.js` (Morvain), `render.js` (card faces and table), `effects.js`, `audio.js`, `rng.js`, `main.js` (controller).

---

<sub>Entered on [make.fun](https://make.fun/?ref=aj338b11&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
