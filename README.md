[![Make the best maze game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/satupramudita/tidechart-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/satupramudita/tidechart-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Tidechart — The Flooded Atlas

A maze game about charting a drowned city before the tide takes it back.
Three flooded charts, each a braided maze of channels between stone levees.
Gather every chart fragment hiding in the dead ends to unlock the lighthouse
**exit gate**, ink the map as you sail, and get out before the tide rises
over the levees. Every run is timed and step-counted against par.

This is an entry for [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) on make.fun.

## How it plays

- **Sail** with WASD / arrow keys, hold Shift for full sail, or **click any
  channel** and the boat auto-sails the route (any key takes the helm back).
- **The chart inks as you go** — the parchment map on the right fills in
  around your boat, keeps your wake trail, and always marks the lighthouse
  exit with a star, found or not.
- **Fragments open the gate.** The exit is locked until every fragment on
  the chart is gathered, so the shortest line out is never the whole run.
- **The tide is the clock.** Each chart has a tide budget; run out and the
  chart floods, costing 300 points and a re-sail of the same maze.
- **Water has opinions:** currents shove the boat along their channel,
  shoals drag the hull, and whirlpools (charts II–III) trade you across
  the map. A compass hint (Space, −75) dashes a gold route to the next
  fragment or the gate.
- **Three charts, three tides.** Charts grow from 17×12 to 25×16 with more
  fragments and hazards; Calm / Brisk / Storm tides trade time for score.
  Score rewards fragments, tide to spare, and steps under par.

## Run it

Serve `game/` with any static server and open `index.html` — no build step,
no library, no network request; every sound is synthesised in WebAudio.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node 22.18 or later, standard library only. The program copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` there with
the vendored make.fun library; two runs write the same bytes.

## Layout

- `game/src/maze.js` — seeded braided-maze generation and placement
- `game/src/pathfind.js` — A* for click-to-sail and the compass
- `game/src/render.js` — the flooded chart, boat, inked minimap, panels
- `game/src/main.js` — game loop, movement, collision, scoring, tides
- `game/src/audio.js` — synthesised water, bells and harbour sounds
- `game/src/shots.js` — honest screenshot staging (`?shot=cover` etc.)

## License

MIT — see [LICENSE](LICENSE).
