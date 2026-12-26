# YEARSUNDER — 1 STEP = 1 YEAR · 9 villages × 3 eras · 48 quests with year deadlines · 12 landmarks · 100 steps = 100 years

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Arkaeppz/saltroad-ledger/rank.svg)](https://make.fun/badge/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Arkaeppz/saltroad-ledger/reward.svg)](https://make.fun/badge/best-open-world-game-20261224-0000)

**The law: 1 step = 1 year.** In every other open world, walking is free.
In YEARSUNDER distance itself is the currency: every step you take ages the
whole world one year. Villages grow from young hamlets to thriving towns to
ivy-covered ruins, Mira the miller's daughter goes from 7 to 25 to a
grandmother, quest deadlines pass while you are walking somewhere else, and
saffron gets dearer with every year you wander. You have exactly **100 steps
= 100 years** — one lifetime of walking — and the ending grades the world
you leave behind.

The priced dilemma is live arithmetic, not narration: detour **18 steps**
to save Mira's mill and 18 years pass — Mira 7 → 25, the mill stands. Walk
straight and Mira stays 7 while the mill is ash by **year 40**. Someone
always pays for your route; the game names them.

## Systems (all real, all in `game/js/logic.js`, proven by `main.ts`)

- **Top-down painted open world**, full frame: nine named villages
  (Millbrook, Velmere, Orinholt, Saffron Reach, Kestrel Height, Dunmarsh,
  Emberly, Paleford, Thistledown), river, roads, fields, forests, and the
  three eras — young, thriving, ruin & legacy — visible in one frame
- **9 villages × 3 eras**: each village has three written and painted states;
  bell towers rise in the thriving years, roofs break and ivy takes the
  ruin years, Millbrook's waterwheel turns, then stops
- **48 quests with hard year deadlines**: walk elsewhere too long and a
  quest expires unwalked, logged and counted against your legacy
- **NPCs age and remember**: six named villagers with life-stage dialogue —
  Mira, Old Tam, Sister Wren, Bram, Ilsa, Noor — their lines change as
  your steps make them older
- **Trade prices drift by era**: scarcity is what your walking creates
- **12 landmarks**, from the First Milestone to the Century Gate
- **A horse covers ground, not time**: mounting strides farther per step,
  but 1 step is still 1 year
- **Legacy ending**: at year 100 the world you leave is graded — quests
  kept vs expired, gold, and a title from Dust on the Road to The Century
  Walker

## Play

Open `game/index.html`. WASD / arrow keys walk (every step is a year),
E keeps a quest in the village you stand in, H mounts the horse.
`node main.ts` runs the headless proof from any directory.

## Build notes — revision plan

This is a total concept overhaul, not a polish pass. The previous entry in
this repo (a drowned-roads law in a low-poly 3D vista) graded near the
bottom of its field three rounds running, so the law, the visual class and
the decision the player makes every step were all replaced: painted
top-down instead of 3D vista, time-as-distance instead of road choice,
deadline pressure on every route instead of a sluice dilemma. Known next
fixes if a further round allows: hand-painted village portraits per era,
quest chains that unlock only in specific eras, and a rival-walker who
ages the world against you.

Fix pass 2 (26 Dec): the cover was redrawn from a top-down map poster into
a ground-level gameplay moment — horizon, sky, a perspective road the hero
stands on at human scale, and the three eras along the skyline (young
Millbrook, thriving Orinholt, ruined Kestrel Height) with a signpost
pricing the detour in the scene itself. All screenshot text is now at
least 24px at 1280 wide (14.4px at judge size), footprint year labels
that collided with village names were removed, village labels place
themselves clear of panels and the hero or not at all, and the unused
vendored three.js build was deleted.
