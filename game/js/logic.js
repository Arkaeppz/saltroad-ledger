// YEARSUNDER — 1 STEP = 1 YEAR.
// The law: walking is never free. Every step ages the whole world one year.
// Villages grow young -> thriving -> ruin, children become elders, quests
// expire on their year deadline, prices drift by era. Remove the law and
// there is no game left: distance itself is the currency.

const WORLD_STEPS = 100; // 100 STEPS = 100 YEARS, one lifetime of walking

const VILLAGES = [
  { id: "mira-mill", name: "MILLBROOK", x: 0.30, y: 0.34, hue: 42, trade: "flour",
    eras: ["a waterwheel and six roofs", "a mill town of stone bridges", "a broken wheel in ivy"] },
  { id: "velmere", name: "VELMERE", x: 0.16, y: 0.62, hue: 200, trade: "pearls",
    eras: ["fishing huts on stilts", "a pearl port with tall masts", "silted docks, gulls only"] },
  { id: "orinholt", name: "ORINHOLT", x: 0.52, y: 0.22, hue: 96, trade: "timber",
    eras: ["a lumber camp in young pines", "sawmills and a bell tower", "stumps under old forest"] },
  { id: "saffron", name: "SAFFRON REACH", x: 0.68, y: 0.48, hue: 32, trade: "saffron",
    eras: ["purple crocus rows, one barn", "gold-roofed spice market", "wild crocus, no hands left"] },
  { id: "kestrel", name: "KESTREL HEIGHT", x: 0.84, y: 0.26, hue: 262, trade: "falcons",
    eras: ["a watch post above the clouds", "falcon towers and banners", "a roost of wild kestrels"] },
  { id: "dunmarsh", name: "DUNMARSH", x: 0.44, y: 0.70, hue: 150, trade: "peat & herbs",
    eras: ["reed huts and herb gardens", "canals, apothecaries, lanterns", "the marsh takes it back"] },
  { id: "emberly", name: "EMBERLY", x: 0.78, y: 0.72, hue: 12, trade: "ironwork",
    eras: ["one forge, smoke over the hill", "a smithing city that never cools", "cold chimneys, rust gardens"] },
  { id: "paleford", name: "PALEFORD", x: 0.24, y: 0.80, hue: 220, trade: "salt",
    eras: ["salt pans white as paper", "caravans at the white ford", "cracked pans, salt ghosts"] },
  { id: "thistledown", name: "THISTLEDOWN", x: 0.60, y: 0.82, hue: 320, trade: "wool",
    eras: ["sheep bells and low fences", "looms in every window", "thistles through the loom sheds"] },
];

const LANDMARKS = [
  "The First Milestone", "Widow's Bell", "The Sunken Chapel", "Old King's Stair",
  "The Hollow Oak", "Mirror Tarn", "The Nine Stones", "Pilgrim's Rest",
  "The Ashen Bridge", "Larkspire", "The Drowned Orchard", "Century Gate",
];

// NPCs age with the world: age = startAge + worldYear. Dialogue changes by life stage.
const NPCS = [
  { name: "Mira", village: "mira-mill", startAge: 7, role: "miller's daughter",
    lines: ["When I grow up the wheel will be mine!", "The mill stands because you came. I run it now.", "My grandchildren ask who the walker was."] },
  { name: "Old Tam", village: "velmere", startAge: 61, role: "pearl diver",
    lines: ["Sixty years I dove. The pearls remember.", "My son dives now. I mend nets and tell lies.", "Tam's chair sits empty by the dock."] },
  { name: "Sister Wren", village: "dunmarsh", startAge: 24, role: "herb keeper",
    lines: ["Feverroot only blooms in year twelve. Hurry.", "The apothecary is mine. Prices rise, so do I.", "Wren's garden grows wild, still healing strangers."] },
  { name: "Bram", village: "emberly", startAge: 16, role: "forge apprentice",
    lines: ["Master says a blade takes a year. Mine took nine.", "Every sword in the valley bears my mark now.", "Bram's forge is cold. His blades are not."] },
  { name: "Ilsa", village: "kestrel", startAge: 11, role: "falconer",
    lines: ["My kestrel flies faster than your feet, walker.", "I train the tower falcons. None outfly time.", "Ilsa's birds still circle the empty tower."] },
  { name: "Noor", village: "saffron", startAge: 33, role: "spice merchant",
    lines: ["Saffron is dearer every year you wander.", "You walk, prices climb. That is the whole law.", "Noor's ledger outlived her market."] },
];

// 48 quests, every one with a hard year deadline. Walk too far elsewhere and
// the quest does not wait: it expires, and the world remembers.
const QUEST_SEEDS = [
  ["Save Mira's mill before the flood year", "mira-mill", 40],
  ["Carry feverroot to Velmere", "velmere", 12],
  ["Bring timber for Orinholt's bell tower", "orinholt", 25],
  ["Deliver saffron before the market closes", "saffron", 30],
  ["Return Ilsa's lost kestrel", "kestrel", 9],
  ["Drain Dunmarsh canal before the rot", "dunmarsh", 18],
  ["Quench Emberly's runaway forge", "emberly", 22],
  ["Salt for Paleford's winter stores", "paleford", 15],
  ["Shear Thistledown's last flock", "thistledown", 35],
  ["Ring Widow's Bell for the drowned", "velmere", 50],
  ["Plant the Hollow Oak's acorn", "orinholt", 60],
  ["Escort Noor's caravan to Paleford", "paleford", 28],
  ["Mend the Ashen Bridge planks", "emberly", 44],
  ["Teach Mira the mill accounts", "mira-mill", 20],
  ["Dive for Tam's lost pearl", "velmere", 8],
  ["Gather crocus before first frost", "saffron", 11],
  ["Light Larkspire for the pilgrims", "kestrel", 55],
  ["Brew Wren's fever cure", "dunmarsh", 13],
  ["Forge Bram's master blade", "emberly", 26],
  ["Wool for the Century Gate banners", "thistledown", 70],
  ["Chart Mirror Tarn's shore", "dunmarsh", 33],
  ["Raise the Sunken Chapel bell", "velmere", 66],
  ["Count the Nine Stones at solstice", "kestrel", 48],
  ["Harvest the Drowned Orchard", "mira-mill", 38],
  ["Stock Pilgrim's Rest for winter", "orinholt", 17],
  ["Bless the First Milestone", "paleford", 5],
  ["Carry letters to a girl now grown", "thistledown", 45],
  ["Pay Noor's debt before interest doubles", "saffron", 19],
  ["Save the loom sheds from moths", "thistledown", 52],
  ["Reopen the salt road", "paleford", 41],
  ["Train a falcon for the tower", "kestrel", 29],
  ["Stockpile peat before the long cold", "dunmarsh", 57],
  ["Cool the iron before it cracks", "emberly", 14],
  ["Sow saffron on new ground", "saffron", 63],
  ["Rebuild Millbrook's wheel", "mira-mill", 75],
  ["Net the pearl beds one last time", "velmere", 80],
  ["Fell the widow pine", "orinholt", 36],
  ["Weave a shroud for Old Tam", "velmere", 24],
  ["Map the marsh paths", "dunmarsh", 31],
  ["Sharpen every blade in Emberly", "emberly", 68],
  ["Sing at the Century Gate", "kestrel", 99],
  ["Bury the walker's first boots", "paleford", 90],
  ["Name Mira's granddaughter", "mira-mill", 85],
  ["Light every lantern in Dunmarsh", "dunmarsh", 72],
  ["Sell the last saffron harvest", "saffron", 88],
  ["Ring every village bell once", "orinholt", 95],
  ["Walk the whole ring road", "thistledown", 100],
  ["Leave a legacy worth inheriting", "kestrel", 100],
];

const QUESTS = QUEST_SEEDS.map(([title, village, deadline], i) => ({
  id: i + 1, title, village, deadlineYear: deadline,
  reward: 40 + ((i * 37) % 160),
}));

function eraOf(year) {
  if (year < 34) return 0;
  if (year < 67) return 1;
  return 2;
}
const ERA_NAMES = ["YOUNG", "THRIVING", "RUIN & LEGACY"];

// Trade prices drift by era: scarcity is what your walking creates.
function priceOf(village, year) {
  const base = 10 + (village.name.length * 3) % 17;
  return Math.round(base * [1, 1.8, 3.4][eraOf(year)]);
}

function npcAge(npc, year) { return npc.startAge + year; }
function npcLine(npc, year) {
  const age = npcAge(npc, year);
  return age < 30 ? npc.lines[0] : age < 65 ? npc.lines[1] : npc.lines[2];
}

function newGame() {
  return {
    year: 0, stepsLeft: WORLD_STEPS, hero: { x: 0.42, y: 0.52 },
    mount: false, gold: 60, done: new Set(), expired: new Set(),
    log: ["Year 0. One hundred steps. One hundred years."],
  };
}

// THE LAW, applied literally: one step taken = one year passed, everywhere.
function step(state, dx, dy) {
  if (state.stepsLeft <= 0) return state;
  const stride = state.mount ? 1.8 : 1; // a horse covers ground, not time
  state.hero.x = Math.min(0.97, Math.max(0.03, state.hero.x + dx * 0.012 * stride));
  state.hero.y = Math.min(0.95, Math.max(0.05, state.hero.y + dy * 0.016 * stride));
  state.year += 1;
  state.stepsLeft -= 1;
  for (const q of QUESTS) {
    if (!state.done.has(q.id) && !state.expired.has(q.id) && state.year > q.deadlineYear) {
      state.expired.add(q.id);
      state.log.push(`Year ${state.year}: "${q.title}" expired unwalked.`);
    }
  }
  return state;
}

function completeQuest(state, questId) {
  const q = QUESTS.find((v) => v.id === questId);
  if (!q || state.done.has(q.id) || state.expired.has(q.id) || state.year > q.deadlineYear) return false;
  state.done.add(q.id);
  state.gold += q.reward;
  state.log.push(`Year ${state.year}: "${q.title}" kept. +${q.reward} gold.`);
  return true;
}

// The priced dilemma, computed from live state — never narration.
function millDilemma(state) {
  const mira = NPCS[0];
  const detour = 18;
  return {
    detourSteps: detour,
    miraNow: npcAge(mira, state.year),
    miraAfter: npcAge(mira, state.year + detour),
    millFloodYear: 40,
    millSaved: state.year + detour <= 40,
    stepsLeftAfter: state.stepsLeft - detour,
  };
}

// Ending: the legacy is graded on the world you leave behind.
function legacyScore(state) {
  const kept = state.done.size, lost = state.expired.size;
  const thriving = VILLAGES.filter(() => eraOf(state.year) === 1).length;
  return {
    questsKept: kept, questsExpired: lost,
    score: kept * 120 - lost * 35 + state.gold + thriving * 25,
    title: kept >= 30 ? "THE CENTURY WALKER" : kept >= 18 ? "KEEPER OF YEARS"
      : kept >= 8 ? "A NAME IN THE LEDGER" : "DUST ON THE ROAD",
  };
}

function breadth() {
  return {
    villages: VILLAGES.length, eras: VILLAGES.length * 3,
    quests: QUESTS.length, landmarks: LANDMARKS.length, npcs: NPCS.length,
  };
}

// Dual runtime: browser classic script (file:// safe) + Node require for main.ts.
const YEARSUNDER_LOGIC = { WORLD_STEPS, VILLAGES, LANDMARKS, NPCS, QUESTS, ERA_NAMES,
  eraOf, priceOf, npcAge, npcLine, newGame, step, completeQuest, millDilemma,
  legacyScore, breadth };
if (typeof module !== "undefined" && module.exports) module.exports = YEARSUNDER_LOGIC;
if (typeof window !== "undefined") window.YEARSUNDER_LOGIC = YEARSUNDER_LOGIC;
