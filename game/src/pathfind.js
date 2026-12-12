// Click-to-sail and the compass hint share one A* search over open channels.


function findRoute(chart, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const open = [{ x: from.x, y: from.y, g: 0, f: 0, parent: null }];
  const best = new Map([[key(from.x, from.y), 0]]);
  const heuristic = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);
  while (open.length) {
    let at = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[at].f) at = i;
    const cur = open.splice(at, 1)[0];
    if (cur.x === to.x && cur.y === to.y) {
      const route = [];
      for (let node = cur; node; node = node.parent) route.push({ x: node.x, y: node.y });
      return route.reverse();
    }
    for (const { cell } of openNeighbours(chart, cur.x, cur.y)) {
      const g = cur.g + 1;
      const k = key(cell.x, cell.y);
      if (best.has(k) && best.get(k) <= g) continue;
      best.set(k, g);
      open.push({ x: cell.x, y: cell.y, g, f: g + heuristic(cell.x, cell.y), parent: cur });
    }
  }
  return null;
}

// The nearest goal the compass can point at: an unclaimed fragment first,
// otherwise the lighthouse gate.
function compassTarget(chart, from) {
  let target = null;
  let route = null;
  for (const fragment of chart.fragments) {
    if (fragment.taken) continue;
    const candidate = findRoute(chart, from, fragment);
    if (candidate && (!route || candidate.length < route.length)) {
      target = { kind: 'fragment', x: fragment.x, y: fragment.y };
      route = candidate;
    }
  }
  if (!target) {
    target = { kind: 'exit', x: chart.exit.x, y: chart.exit.y };
    route = findRoute(chart, from, chart.exit);
  }
  return { target, route };
}
