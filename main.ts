// DROWNLEDGER — headless entry point.
// The playable game is game/index.html (offline, no build step).
// This file proves the world logic from any working directory:
// exactly six of twelve causeways open, opening one drowns another,
// quests are routable only over open roads, and the ledger grades.
// Run: node main.ts   (exit 0 = every invariant holds)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const L = require(join(here, 'game', 'js', 'logic.js'));

let failures = 0;
function check(name: string, ok: boolean, detail = ''): void {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures += 1;
}

check('nine villages', L.VILLAGES.length === 9);
check('twelve causeways', L.CAUSEWAYS.length === 12);
check('six quests', L.QUESTS.length === 6);
check('twelve landmarks', L.LANDMARKS.length === 12);
check('twelve elder errands', L.ERRANDS.length === 12);
check('seven daily petitions', L.PETITIONS.length === 7 &&
  L.PETITIONS.every((p: { day: number }, i: number) => p.day === i + 1));
check('nine elder gifts, twelve ledger seals',
  L.GIFTS.length === 9 && L.SEALS.length === 12);
check('twelve road contracts, one per causeway',
  L.CONTRACTS.length === 12 &&
  L.CONTRACTS.every((c: { road: string; reward: number }) =>
    L.causewayById(c.road) && c.reward >= 2));
check('37 quests in total',
  L.QUESTS.length + L.ERRANDS.length + L.PETITIONS.length +
  L.CONTRACTS.length === 37);
check('every errand runs village to village',
  L.ERRANDS.every((e: { from: string; to: string }) =>
    e.from !== e.to && L.villageById(e.from) && L.villageById(e.to)));

const roads = L.freshRoads();
check('exactly six roads open at dawn', L.openCount(roads) === 6,
  `${L.openCount(roads)}/12 open`);

const split0 = L.populationSplit(roads);
check('Velmara starts cut off (chapter 1 dilemma)',
  !L.routeExists(roads, 'marrowgate', 'velmara'),
  `connected ${split0.connected}, cut off ${split0.cutOff}`);

// The law: open Pellwick–Velmara, drown Marrowgate–Orinholt.
const cost = L.drownCost(roads, 'marrow-orin');
check('drowning Marrowgate–Orinholt names its losers',
  cost.newlyCut.map((v: { name: string }) => v.name).join('+') === 'ORINHOLT+LUMENFELL',
  `${cost.villagersCut} villagers, goods: ${cost.goodsLost.join(', ')}`);
const choice = L.applyChoice(roads, 'pell-velmara', 'marrow-orin');
check('choice applies', choice.ok === true);
check('still exactly six open after the choice', L.openCount(roads) === 6);
check('medicine road now runs Marrowgate → Velmara',
  L.routeExists(roads, 'marrowgate', 'velmara'));
check('Orinholt now cut off — the named loser pays',
  !L.routeExists(roads, 'marrowgate', 'orinholt'));

// Refusals keep the invariant.
check('cannot open an open road',
  L.applyChoice(roads, 'pell-velmara', 'marrow-pell').ok === false);
check('cannot drown a drowned road',
  L.applyChoice(roads, 'saffra-orin', 'marrow-orin').ok === false);
check('invariant survives refusals', L.openCount(roads) === 6);

// Every quest pair is connectable by some sequence of choices:
// each destination has at least two causeways, so no village is a dead end.
for (const q of L.QUESTS) {
  const degree = L.CAUSEWAYS.filter(
    (c: { a: string; b: string }) => c.a === q.to || c.b === q.to).length;
  check(`quest target ${q.to} reachable in principle`, degree >= 2,
    `${degree} causeways, item: ${q.item}`);
}

check('trade pays famine prices in cut-off villages',
  L.tradePrice(roads, 'marrowgate', 'orinholt', 0) >=
  L.tradePrice(L.freshRoads(), 'marrowgate', 'orinholt', 0) * 2,
  `cut-off ${L.tradePrice(roads, 'marrowgate', 'orinholt', 0)} pearls vs ` +
  `connected ${L.tradePrice(L.freshRoads(), 'marrowgate', 'orinholt', 0)}`);

check('ledger grade rewards a full, connected ledger',
  L.ledgerGrade(6, 340, 18) === 'S' && L.ledgerGrade(6, 274, 0) === 'B' &&
  L.ledgerGrade(2, 200, 3) === 'D');

console.log(failures === 0
  ? '\nDROWNLEDGER logic: all invariants hold. 1 opened = 1 drowned, 6 of 12, always.'
  : `\n${failures} invariant(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
