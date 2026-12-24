# DROWNLEDGER — 1 road opened = 1 road drowned · 9 villages · 12 causeways · 6 open, always · 37 quests · 9 elder gifts · 12 seals · 7 days

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Arkaeppz/saltroad-ledger/rank.svg)](https://make.fun/badge/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Arkaeppz/saltroad-ledger/reward.svg)](https://make.fun/badge/best-open-world-game-20261224-0000)

**The law: 1 road opened = 1 road drowned.** In every other open world,
unlocking a road is permanent progress. In DROWNLEDGER the sea keeps
exactly **six of the twelve causeways** above water. You are the Road
Warden of nine villages: every causeway you raise with a sluice wheel
sends another under, and you choose which one — the dilemma card names
the village that pays, its population, and the goods that vanish with it.
Open the road to VELMARA so the fever medicine arrives for 42 villagers,
and ORINHOLT's 37 watch the water rise over their pearl beds. Every
choice is written in the tide ledger, and the ledger grades you at the
Festival of Six Roads.

## Systems

- Full 3D open world (Three.js, vendored, offline): nine named island
  villages with elders, wandering villagers, market stalls, windmills,
  two lighthouses, boats, birds, landmarks and a day–dusk–night tide
  clock, under a golden-hour sky
- **The law applied literally**: 12 causeways on a real road graph,
  exactly 6 open at every moment; opening a drowned road forces a
  choice of which open road drowns, with live consequences itemised
  (villages cut off, population, goods lost) before you commit. Roads
  visibly rise and sink; the invariant is enforced in `game/js/logic.js`
  and proven headlessly by `main.ts`
- 6-chapter delivery campaign: fever medicine, winter grain, a wedding
  bell, lighthouse oil, seed grain and the festival lanterns, each
  forcing new road choices as the network you built turns against you
- 12 elder errands between chapters (accept from one elder, deliver to
  another, paid in salt pearls and reputation), market prices that move
  with the network: cut-off villages charge famine ×3, remembered
  friends ×0.8, villages you drowned ×1.5 — shown live on the chart
- 12 road contracts nailed to causeway midpoint shrines (ride an open
  road there, press C): re-lay planks, re-hang lanterns, clear eelgrass —
  a drowned road's contract is unreachable until you raise it, so the
  law prices even the side work
- 7 daily petitions that expire at dusk (miss one and the petitioner
  remembers), a real trade economy — buy any village's goods for 2
  pearls (B), sell where your road network makes them scarce (N),
  famine ×3 in cut-off villages — plus 9 elder gifts earned by
  reputation (saddlebags, horseshoes, tide lantern…) and 12 named
  ledger seals for named deeds
- 7-day limit with a real lose state; win screen with the full tide
  ledger and a grade (S/A/B/C/D) from deliveries, connected population
  and salt pearls
- Rideable horse with gallop and stamina, wading slowdown in the sea,
  18 glowing salt pearls hidden along the roads, 12 named landmarks
- Live HUD: chapter objective, tide clock, roads open 6/12, connected
  vs cut-off population, stamina, minimap with open/drowned roads;
  full chart (M) and tide ledger (L) overlays
- Cut-off villages charge famine prices and remember what you did:
  per-village reputation shifts with every delivery and drowning

## Controls

- **WASD / arrows** walk · **drag mouse** camera · **wheel** zoom
- **E** turn a sluice wheel, talk to elders, take/deliver quest items
- **1–6 / click** choose which road drowns · **ESC** keep every road
- **F** mount/dismount horse (seated astride, reins in hand) · **Shift** gallop
- **B** buy village goods · **N** sell cargo to an elder
- **M** full map · **L** tide ledger · **R** restart without reload

## Run

Open `game/index.html` in a desktop browser — no network, no build step.
Or `node serve.ts` and visit http://localhost:8126.
Headless logic proof from any directory: `node main.ts` (exit 0).

## Screenshots

1. `screenshots/1-cover.jpg` — title strip over the full archipelago vista, law and dilemma
2. `screenshots/2-play.jpg` — galloping an open causeway toward Tarnis, slim HUD and minimap live
3. `screenshots/4-sluice.jpg` — route chart (6 open, 6 drowned) beside the priced choice of who drowns
4. `screenshots/5-win.jpg` — the Festival of Six Roads, ledger grade beside the scene

## License

MIT — see `LICENSE`. Three.js is vendored under its own MIT license.
