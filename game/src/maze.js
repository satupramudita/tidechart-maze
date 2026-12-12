// Chart generation: a braided maze of flooded channels between stone levees.
// Walls live on cell edges; every cell is water you can sail.


const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's', name: 'north' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w', name: 'east' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n', name: 'south' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e', name: 'west' },
];

function key(x, y) { return `${x},${y}`; }

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  return cells;
}

function cellAt(chart, x, y) {
  if (x < 0 || y < 0 || x >= chart.cols || y >= chart.rows) return null;
  return chart.cells[y * chart.cols + x];
}

function openNeighbours(chart, x, y) {
  const cell = cellAt(chart, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const next = cellAt(chart, x + dir.dx, y + dir.dy);
    if (next) out.push({ cell: next, dir });
  }
  return out;
}

// Breadth-first distances over open channels; the spine of placement and par.
function floodDistances(chart, start) {
  const dist = new Map([[key(start.x, start.y), 0]]);
  const prev = new Map();
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(key(cur.x, cur.y));
    for (const { cell } of openNeighbours(chart, cur.x, cur.y)) {
      const k = key(cell.x, cell.y);
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        prev.set(k, cur);
        queue.push(cell);
      }
    }
  }
  return { dist, prev };
}

function routeBetween(chart, from, to) {
  const { dist, prev } = floodDistances(chart, from);
  if (!dist.has(key(to.x, to.y))) return null;
  const route = [to];
  let cur = to;
  while (!(cur.x === from.x && cur.y === from.y)) {
    cur = prev.get(key(cur.x, cur.y));
    if (!cur) return null;
    route.push(cur);
  }
  return route.reverse();
}

function carveMaze(chart, rng) {
  const stack = [chart.cells[0]];
  chart.cells[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: cellAt(chart, cur.x + dir.dx, cur.y + dir.dy) }))
      .filter(({ next }) => next && !next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { dir, next } = rng.pick(options);
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
}

// Knock out a few extra walls so a wrong turn can loop back instead of
// always dead-ending: routes become choices, not just memory tests.
function braidMaze(chart, rng, braid) {
  const candidates = [];
  for (const cell of chart.cells) {
    for (const dir of DIRS) {
      const next = cellAt(chart, cell.x + dir.dx, cell.y + dir.dy);
      if (next && cell.walls[dir.wall]) candidates.push({ cell, dir, next });
    }
  }
  const count = Math.floor(candidates.length * braid);
  for (const { cell, dir, next } of rng.shuffle(candidates).slice(0, count)) {
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
  }
}

function deadEnds(chart) {
  return chart.cells.filter((cell) => openNeighbours(chart, cell.x, cell.y).length === 1);
}

function spreadPicks(chart, rng, count, forbidden, minGap) {
  const picks = [];
  const pool = rng.shuffle(chart.cells.filter((c) => !forbidden.has(key(c.x, c.y))));
  for (const cell of pool) {
    if (picks.length >= count) break;
    const far = picks.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= minGap);
    if (far) picks.push(cell);
  }
  for (const cell of pool) {
    if (picks.length >= count) break;
    if (!picks.includes(cell)) picks.push(cell);
  }
  return picks;
}

function generateChart(spec, seedText) {
  const rng = makeRandom(seedText);
  const chart = {
    cols: spec.cols, rows: spec.rows, spec,
    cells: blankCells(spec.cols, spec.rows),
    start: { x: 0, y: spec.rows - 1 },
    exit: { x: spec.cols - 1, y: 0 },
    fragments: [], currents: new Map(), sandbars: new Set(), whirlpools: [],
    parSteps: 0,
  };
  carveMaze(chart, rng);
  braidMaze(chart, rng, spec.braid);

  // The exit is the farthest reachable corner-ish cell from the harbour,
  // so the way out is always worth the sail.
  const { dist } = floodDistances(chart, chart.start);
  let best = chart.exit, bestScore = -1;
  for (const cell of chart.cells) {
    const d = dist.get(key(cell.x, cell.y)) ?? 0;
    const cornerPull = cell.x * 1.6 - cell.y * 1.2;
    if (d + cornerPull > bestScore && !(cell.x === chart.start.x && cell.y === chart.start.y)) {
      bestScore = d + cornerPull;
      best = { x: cell.x, y: cell.y };
    }
  }
  chart.exit = best;
  chart.parSteps = dist.get(key(best.x, best.y)) ?? 0;

  // Fragments hide in dead ends far from the start: detours with a prize.
  const ends = deadEnds(chart)
    .filter((c) => !(c.x === chart.start.x && c.y === chart.start.y)
      && !(c.x === chart.exit.x && c.y === chart.exit.y))
    .sort((a, b) => (dist.get(key(b.x, b.y)) ?? 0) - (dist.get(key(a.x, a.y)) ?? 0));
  const forbidden = new Set([key(chart.start.x, chart.start.y), key(chart.exit.x, chart.exit.y)]);
  const fragmentCells = [];
  for (const cell of rng.shuffle(ends.slice(0, Math.max(8, ends.length >> 1)))) {
    if (fragmentCells.length >= spec.fragments) break;
    if (fragmentCells.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= 5)) {
      fragmentCells.push(cell);
    }
  }
  if (fragmentCells.length < spec.fragments) {
    fragmentCells.push(...spreadPicks(chart, rng, spec.fragments - fragmentCells.length,
      new Set([...forbidden, ...fragmentCells.map((c) => key(c.x, c.y))]), 4));
  }
  chart.fragments = fragmentCells.map((c, i) => ({ x: c.x, y: c.y, id: i, taken: false }));
  for (const f of chart.fragments) forbidden.add(key(f.x, f.y));

  // Currents push with the channel; sandbars drag; whirlpools come in pairs.
  for (const cell of spreadPicks(chart, rng, spec.currents, forbidden, 3)) {
    const open = openNeighbours(chart, cell.x, cell.y);
    if (open.length) {
      const dir = rng.pick(open).dir;
      chart.currents.set(key(cell.x, cell.y), { dx: dir.dx, dy: dir.dy });
      forbidden.add(key(cell.x, cell.y));
    }
  }
  for (const cell of spreadPicks(chart, rng, spec.sandbars, forbidden, 3)) {
    chart.sandbars.add(key(cell.x, cell.y));
    forbidden.add(key(cell.x, cell.y));
  }
  for (let i = 0; i < spec.whirlpools; i++) {
    const pair = spreadPicks(chart, rng, 2, forbidden, 8);
    if (pair.length === 2) {
      chart.whirlpools.push({ a: { x: pair[0].x, y: pair[0].y }, b: { x: pair[1].x, y: pair[1].y } });
      forbidden.add(key(pair[0].x, pair[0].y));
      forbidden.add(key(pair[1].x, pair[1].y));
    }
  }
  return chart;
}

// Ink the chart around a cell: the boat sees its own channel and one bend beyond.
function inkAround(chart, inked, cx, cy, radius = 2) {
  let newly = 0;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!cellAt(chart, x, y)) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) > radius + 1) continue;
      const k = key(x, y);
      if (!inked.has(k)) { inked.add(k); newly++; }
    }
  }
  return newly;
}

function decorationAt(x, y) {
  return cellNoise(x, y, 11);
}
