// DROWNLEDGER — pure world logic, shared by the browser game and main.ts.
// The law of this world: exactly six of the twelve causeways stand above
// water at any moment. Opening a drowned road drowns an open one.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DrownledgerLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Nine villages on nine isles. x/z are world units, pop is villagers,
  // goods is what the village sells, roof is its house colour.
  var VILLAGES = [
    { id: 'marrowgate', name: 'MARROWGATE', x: 0,    z: 26,  r: 17, pop: 64, goods: 'salt & rope',     elder: 'Elder Wren',  roof: 0xb84a32 },
    { id: 'velmara',    name: 'VELMARA',    x: -52,  z: -6,  r: 15, pop: 42, goods: 'fever herbs',     elder: 'Elder Sella', roof: 0x2e7d6b },
    { id: 'orinholt',   name: 'ORINHOLT',   x: 50,   z: 8,   r: 15, pop: 37, goods: 'salt pearls',     elder: 'Elder Orin',  roof: 0x7a4a9e },
    { id: 'pellwick',   name: 'PELLWICK',   x: -34,  z: 44,  r: 14, pop: 48, goods: 'grain & flour',   elder: 'Elder Pell',  roof: 0xc98a2d },
    { id: 'saffra',     name: 'SAFFRA',     x: 38,   z: 48,  r: 14, pop: 51, goods: 'saffron dye',     elder: 'Elder Saf',   roof: 0xd4a017 },
    { id: 'brineholm',  name: 'BRINEHOLM',  x: -58,  z: -44, r: 14, pop: 33, goods: 'smoked fish',     elder: 'Elder Brin',  roof: 0x38618c },
    { id: 'tarnis',     name: 'TARNIS',     x: 6,    z: -34, r: 15, pop: 45, goods: 'timber & tar',    elder: 'Elder Tarn',  roof: 0x5d7a35 },
    { id: 'lumenfell',  name: 'LUMENFELL',  x: 58,   z: -40, r: 14, pop: 29, goods: 'lamp oil',        elder: 'Elder Lumen', roof: 0xa63d5c },
    { id: 'ostreva',    name: 'OSTREVA',    x: -8,   z: -72, r: 13, pop: 26, goods: 'oysters',         elder: 'Elder Ost',   roof: 0x4a7a8c }
  ];

  // Twelve causeways. Exactly six start open; the sea keeps that count.
  var CAUSEWAYS = [
    { id: 'marrow-pell',   a: 'marrowgate', b: 'pellwick',  open: true  },
    { id: 'marrow-saffra', a: 'marrowgate', b: 'saffra',    open: true  },
    { id: 'marrow-orin',   a: 'marrowgate', b: 'orinholt',  open: true  },
    { id: 'marrow-tarnis', a: 'marrowgate', b: 'tarnis',    open: true  },
    { id: 'pell-velmara',  a: 'pellwick',   b: 'velmara',   open: false },
    { id: 'velmara-brine', a: 'velmara',    b: 'brineholm', open: true  },
    { id: 'brine-ostreva', a: 'brineholm',  b: 'ostreva',   open: false },
    { id: 'ostreva-tarnis',a: 'ostreva',    b: 'tarnis',    open: false },
    { id: 'tarnis-lumen',  a: 'tarnis',     b: 'lumenfell', open: false },
    { id: 'lumen-orin',    a: 'lumenfell',  b: 'orinholt',  open: true  },
    { id: 'saffra-orin',   a: 'saffra',     b: 'orinholt',  open: false },
    { id: 'velmara-tarnis',a: 'velmara',    b: 'tarnis',    open: false }
  ];

  var OPEN_ALWAYS = 6;
  var DAYS = 7;

  // Six deliveries, one per chapter, ending in the Festival of Six Roads.
  var QUESTS = [
    { chapter: 'THE FEVER ROAD', item: 'fever medicine', from: 'marrowgate', to: 'velmara',
      brief: 'Carry the fever medicine to VELMARA.',
      why: 'No open road reaches Velmara. Open one — and choose which road drowns.' },
    { chapter: 'GRAIN FOR THE CUT-OFF', item: 'winter grain', from: 'pellwick', to: 'orinholt',
      brief: 'Carry winter grain from PELLWICK to ORINHOLT.',
      why: 'Whichever road you drowned, someone is hungry behind it now.' },
    { chapter: 'THE WEDDING BELL', item: 'wedding bell', from: 'saffra', to: 'lumenfell',
      brief: 'Carry the wedding bell from SAFFRA to LUMENFELL.',
      why: 'A wedding waits on your roads, Warden. So does everyone you cut off.' },
    { chapter: 'OIL FOR THE LIGHT', item: 'lighthouse oil', from: 'lumenfell', to: 'ostreva',
      brief: 'Carry lighthouse oil from LUMENFELL to OSTREVA.',
      why: 'The far light is dark. The sea will take a road for this one too.' },
    { chapter: 'SEED BEFORE THE RAINS', item: 'seed grain', from: 'tarnis', to: 'brineholm',
      brief: 'Carry seed grain from TARNIS to BRINEHOLM.',
      why: 'Planting cannot wait for the tide to change its mind. It never does.' },
    { chapter: 'THE FESTIVAL ROAD', item: 'festival lanterns', from: 'velmara', to: 'marrowgate',
      brief: 'Bring the festival lanterns from VELMARA home to MARROWGATE.',
      why: 'One last road to choose. Then every village eats together — almost.' }
  ];

  // Twelve elder errands between the chapters: small cargo, real reward.
  // Talk to the sending elder to accept, the receiving elder to deliver;
  // each pays one salt pearl and one reputation with the receiver.
  var ERRANDS = [
    { item: 'a jar of marrowgate salt', from: 'marrowgate', to: 'pellwick' },
    { item: 'pellwick flour for the shrine', from: 'pellwick', to: 'saffra' },
    { item: 'saffron dye for festival banners', from: 'saffra', to: 'orinholt' },
    { item: 'a string of salt pearls', from: 'orinholt', to: 'lumenfell' },
    { item: 'lamp wicks, trimmed and oiled', from: 'lumenfell', to: 'tarnis' },
    { item: 'tarnis tar for the sluice gates', from: 'tarnis', to: 'marrowgate' },
    { item: 'fever herbs, dried', from: 'velmara', to: 'brineholm' },
    { item: 'smoked fish for the road crews', from: 'brineholm', to: 'ostreva' },
    { item: 'ostreva oysters on ice', from: 'ostreva', to: 'tarnis' },
    { item: 'a wedding garland', from: 'saffra', to: 'marrowgate' },
    { item: 'grain seed for the high field', from: 'pellwick', to: 'velmara' },
    { item: 'the warden\'s own lantern, mended', from: 'lumenfell', to: 'marrowgate' }
  ];

  // Seven daily petitions: one village begs, one deadline, named reward.
  // Accept from the sender elder, deliver to the petitioner before the
  // day ends; a missed petition costs reputation with the petitioner.
  var PETITIONS = [
    { day: 1, item: 'a midwife\'s kit', from: 'marrowgate', to: 'pellwick', reward: 3 },
    { day: 2, item: 'saffron for a christening', from: 'saffra', to: 'orinholt', reward: 4 },
    { day: 3, item: 'lamp oil for the night watch', from: 'lumenfell', to: 'tarnis', reward: 4 },
    { day: 4, item: 'smoked fish for the sluice crews', from: 'brineholm', to: 'velmara', reward: 5 },
    { day: 5, item: 'oysters for the elder\'s table', from: 'ostreva', to: 'marrowgate', reward: 5 },
    { day: 6, item: 'fever herbs for the ferry house', from: 'velmara', to: 'saffra', reward: 6 },
    { day: 7, item: 'pearls for the festival crown', from: 'orinholt', to: 'marrowgate', reward: 8 }
  ];

  // Twelve road contracts: one named job nailed to each causeway's
  // midpoint shrine. Ride an OPEN road to its shrine and press C to
  // work it — re-lay planks, clear eelgrass, re-hang lanterns. A
  // drowned road's contract cannot be worked until you raise it,
  // so the law prices even the side work. Each pays pearls once.
  var CONTRACTS = [
    { road: 'marrow-pell',   name: 'Re-lay the Pellwick Planks', reward: 2 },
    { road: 'marrow-saffra', name: 'Re-hang the Saffra Lanterns', reward: 2 },
    { road: 'marrow-orin',   name: 'Scrub the Pearl-Bed Rails', reward: 3 },
    { road: 'marrow-tarnis', name: 'Tar the Tarnis Arch Ribs', reward: 3 },
    { road: 'pell-velmara',  name: 'Clear Eelgrass off the Fever Road', reward: 3 },
    { road: 'velmara-brine', name: 'Salt the Brineholm Causeway', reward: 2 },
    { road: 'brine-ostreva', name: 'Raise the Oyster Beds Markers', reward: 4 },
    { road: 'ostreva-tarnis',name: 'Mend the Listening Arch Rope', reward: 4 },
    { road: 'tarnis-lumen',  name: 'Oil the Lumenfell Road Lamps', reward: 3 },
    { road: 'lumen-orin',    name: 'Polish the Pearl Road Bells', reward: 3 },
    { road: 'saffra-orin',   name: 'Dye the Festival Causeway Flags', reward: 4 },
    { road: 'velmara-tarnis',name: 'Cut Back the Fever-Herb Banks', reward: 4 }
  ];

  // Nine elder gifts, earned at reputation +1 with that village.
  var GIFTS = [
    { village: 'marrowgate', name: 'Gilded Saddlebags', effect: '+4 cargo' },
    { village: 'velmara', name: 'Herbalist\'s Charm', effect: 'stamina drains half' },
    { village: 'orinholt', name: 'Pearl Counter\'s Scale', effect: 'sell prices +1' },
    { village: 'pellwick', name: 'Iron Horseshoes', effect: 'gallop faster' },
    { village: 'saffra', name: 'Saffron Banner', effect: 'villagers cheer the Warden' },
    { village: 'brineholm', name: 'Smoked-Fish Rations', effect: 'stamina refills faster' },
    { village: 'tarnis', name: 'Tarred Raincloak', effect: 'squalls cannot slow you' },
    { village: 'lumenfell', name: 'Tide Lantern', effect: 'your light reaches farther' },
    { village: 'ostreva', name: 'Oyster Knife', effect: 'pearls shine through fog' }
  ];

  // Twelve ledger seals: named honours for named deeds.
  var SEALS = [
    'First Choosing', 'Six Roads Kept', 'No Village Forgotten',
    'Pearl Diver', 'Errand Friend', 'Petition Keeper',
    'Salt Merchant', 'Famine Runner', 'Kinder Ledger',
    'Horse of the Causeways', 'Festival Bringer', 'Warden Remembered'
  ];

  var LANDMARKS = [
    'The Drowned Bell', 'Warden\'s Rest', 'Sluice of First Choosing',
    'Pearl Beds of Orin', 'The Leaning Windmill', 'Gullspire Rock',
    'Old Festival Green', 'The Salt Stairs', 'Marrowgate Lighthouse',
    'Widow\'s Causeway Stone', 'The Listening Arch', 'Eelgrass Chapel'
  ];

  function villageById(id) {
    for (var i = 0; i < VILLAGES.length; i++) if (VILLAGES[i].id === id) return VILLAGES[i];
    return null;
  }
  function causewayById(id) {
    for (var i = 0; i < CAUSEWAYS.length; i++) if (CAUSEWAYS[i].id === id) return CAUSEWAYS[i];
    return null;
  }
  function freshRoads() {
    return CAUSEWAYS.map(function (c) { return { id: c.id, a: c.a, b: c.b, open: c.open }; });
  }
  function openCount(roads) {
    return roads.filter(function (r) { return r.open; }).length;
  }
  // Villages reachable from Marrowgate over open roads.
  function connectedSet(roads) {
    var seen = { marrowgate: true }, queue = ['marrowgate'];
    while (queue.length) {
      var cur = queue.shift();
      roads.forEach(function (r) {
        if (!r.open) return;
        var next = r.a === cur ? r.b : (r.b === cur ? r.a : null);
        if (next && !seen[next]) { seen[next] = true; queue.push(next); }
      });
    }
    return seen;
  }
  function populationSplit(roads) {
    var seen = connectedSet(roads), connected = 0, cutOff = 0;
    VILLAGES.forEach(function (v) {
      if (seen[v.id]) connected += v.pop; else cutOff += v.pop;
    });
    return { connected: connected, cutOff: cutOff, seen: seen };
  }
  function routeExists(roads, fromId, toId) {
    var seen = {}, queue = [fromId];
    seen[fromId] = true;
    while (queue.length) {
      var cur = queue.shift();
      if (cur === toId) return true;
      roads.forEach(function (r) {
        if (!r.open) return;
        var next = r.a === cur ? r.b : (r.b === cur ? r.a : null);
        if (next && !seen[next]) { seen[next] = true; queue.push(next); }
      });
    }
    return false;
  }
  // The law itself: raise `raiseId`, drown `drownId`. Refuses anything
  // that would break the invariant of exactly six open roads.
  function applyChoice(roads, raiseId, drownId) {
    var raise = null, drown = null;
    roads.forEach(function (r) {
      if (r.id === raiseId) raise = r;
      if (r.id === drownId) drown = r;
    });
    if (!raise || !drown || raise === drown) return { ok: false, error: 'unknown road' };
    if (raise.open) return { ok: false, error: 'road already open' };
    if (!drown.open) return { ok: false, error: 'road already drowned' };
    raise.open = true;
    drown.open = false;
    if (openCount(roads) !== OPEN_ALWAYS) {
      raise.open = false; drown.open = true;
      return { ok: false, error: 'the sea keeps six roads' };
    }
    return { ok: true, raised: raise, drowned: drown };
  }
  // What drowning this road would cost, for the dilemma card.
  function drownCost(roads, roadId) {
    var copy = roads.map(function (r) {
      return { id: r.id, a: r.a, b: r.b, open: r.id === roadId ? false : r.open };
    });
    var before = populationSplit(roads), after = populationSplit(copy);
    var newlyCut = VILLAGES.filter(function (v) {
      return before.seen[v.id] && !after.seen[v.id];
    });
    return {
      newlyCut: newlyCut,
      villagersCut: after.cutOff - before.cutOff,
      goodsLost: newlyCut.map(function (v) { return v.goods; })
    };
  }
  function roadLabel(road) {
    return villageById(road.a).name + ' — ' + villageById(road.b).name;
  }
  // Trade: buy a village's goods for pearls, sell where the road network
  // makes them scarce. Cut-off buyers pay famine prices; distance pays.
  function tradePrice(roads, fromId, toId, reputation) {
    if (fromId === toId) return 2;
    var A = villageById(fromId), B = villageById(toId);
    var dist = Math.hypot(B.x - A.x, B.z - A.z);
    var seen = connectedSet(roads);
    var price = 3 + Math.floor(dist / 28);
    if (!seen[toId]) price *= 3;
    else if ((reputation || 0) > 0) price = Math.max(3, Math.round(price * 0.8));
    else if ((reputation || 0) < 0) price = Math.round(price * 1.5);
    return price;
  }

  // End grade: deliveries, connected villagers, pearls, and the wider
  // ledger (errands, petitions, seals) all count.
  function ledgerGrade(deliveries, connectedPop, pearls, extra) {
    var score = deliveries * 100 + connectedPop + pearls * 4 + (extra || 0);
    if (deliveries >= 6 && score >= 980) return 'S';
    if (deliveries >= 6 && score >= 900) return 'A';
    if (deliveries >= 6) return 'B';
    if (deliveries >= 4) return 'C';
    return 'D';
  }

  return {
    VILLAGES: VILLAGES, CAUSEWAYS: CAUSEWAYS, QUESTS: QUESTS, ERRANDS: ERRANDS,
    PETITIONS: PETITIONS, CONTRACTS: CONTRACTS, GIFTS: GIFTS, SEALS: SEALS, tradePrice: tradePrice,
    LANDMARKS: LANDMARKS, OPEN_ALWAYS: OPEN_ALWAYS, DAYS: DAYS,
    villageById: villageById, causewayById: causewayById,
    freshRoads: freshRoads, openCount: openCount,
    connectedSet: connectedSet, populationSplit: populationSplit,
    routeExists: routeExists, applyChoice: applyChoice,
    drownCost: drownCost, roadLabel: roadLabel, ledgerGrade: ledgerGrade
  };
});
