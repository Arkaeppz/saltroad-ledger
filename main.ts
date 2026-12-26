// YEARSUNDER headless proof — runs from anywhere, including outside the repo.
// Proves the law in code: 100 steps = 100 years, quests expire on deadline,
// NPCs age, prices drift by era, the dilemma arithmetic is live state.
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const logic = createRequire(import.meta.url)(join(here, "game", "js", "logic.js"));

const { newGame, step, completeQuest, millDilemma, legacyScore, breadth,
  eraOf, npcAge, priceOf, VILLAGES, QUESTS, NPCS } = logic;

function assert(cond: boolean, msg: string) {
  if (!cond) { console.error("FAIL:", msg); process.exit(1); }
  console.log("ok —", msg);
}

const b = breadth();
assert(b.villages === 9 && b.eras === 27, `9 villages x 3 eras (${b.eras} era states)`);
assert(b.quests === 48, `48 quests, every one with a year deadline`);
assert(b.landmarks === 12, `12 landmarks`);
assert(QUESTS.every((q: any) => q.deadlineYear >= 1 && q.deadlineYear <= 100),
  "all quest deadlines inside the century");

const s = newGame();
const d0 = millDilemma(s);
assert(d0.detourSteps === 18 && d0.miraNow === 7 && d0.miraAfter === 25,
  `dilemma arithmetic live: 18 steps, Mira 7 -> 25, mill flood year ${d0.millFloodYear}`);

for (let i = 0; i < 23; i++) step(s, 1, 0);
assert(s.year === 23 && s.stepsLeft === 77, "23 steps taken = year 23, 77 steps left");
assert(npcAge(NPCS[0], s.year) === 30, "Mira aged 7 -> 30 while you walked");
assert(s.expired.size > 0, `${s.expired.size} quests expired unwalked by year 23`);
assert(completeQuest(s, 1) === true, "Mira's mill quest kept before its year-40 deadline");

const p0 = priceOf(VILLAGES[3], 0), p2 = priceOf(VILLAGES[3], 90);
assert(p2 > p0, `saffron price drifts by era: ${p0} young -> ${p2} ruin`);
assert(eraOf(0) === 0 && eraOf(50) === 1 && eraOf(100) === 2, "young / thriving / ruin eras");

const s2 = newGame();
s2.mount = true;
const x0 = s2.hero.x;
step(s2, 1, 0);
assert(s2.year === 1 && s2.hero.x - x0 > 0.012, "horse covers ground, not time: still 1 step = 1 year");

for (let i = 0; i < 77; i++) step(s, 0, 1);
assert(s.year === 100 && s.stepsLeft === 0, "100 STEPS = 100 YEARS, exactly");
const leg = legacyScore(s);
console.log(`legacy: ${leg.title}, kept ${leg.questsKept}, expired ${leg.questsExpired}, score ${leg.score}`);
console.log("YEARSUNDER proof complete: the law holds in code, not just on the cover.");
