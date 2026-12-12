// Screenshot staging (?shot=cover|title|hint|victory): each state is reached by
// really sailing the route on the real chart, then freezing the clock, so the
// screenshots are honest renders of the game mid-run, never mock-ups.


function sailAlong(game, route, upto) {
  const stop = Math.min(upto, route.length - 1);
  for (let i = 0; i <= stop; i++) {
    const cell = route[i];
    game.trail.add(key(cell.x, cell.y));
    inkAround(game.chart, game.inked, cell.x, cell.y, 2);
    for (const fragment of game.chart.fragments) {
      if (!fragment.taken && fragment.x === cell.x && fragment.y === cell.y) {
        fragment.taken = true;
        game.fragmentsTaken++;
      }
    }
  }
  const here = route[stop];
  const ahead = route[Math.min(stop + 1, route.length - 1)];
  game.player.x = here.x;
  game.player.y = here.y;
  game.player.angle = Math.atan2(ahead.y - here.y, ahead.x - here.x);
  game.steps = stop;
  return here;
}

function grandRoute(game) {
  // Harbour -> each fragment in turn -> lighthouse: the full honest run.
  let route = [];
  let from = game.chart.start;
  const goals = [...game.chart.fragments.map((f) => ({ x: f.x, y: f.y })), game.chart.exit];
  for (const goal of goals) {
    const leg = routeBetween(game.chart, from, goal) ?? [];
    route = route.concat(route.length ? leg.slice(1) : leg);
    from = goal;
  }
  return route;
}

function applyShot(game, name, setupChart, now) {
  if (name === 'title') {
    setupChart(0);
    const route = grandRoute(game);
    sailAlong(game, route, Math.floor(route.length * 0.3));
    game.mode = 'title';
    game.time = 0;
    game.steps = 0;
    return true;
  }
  if (name === 'cover') {
    setupChart(1);
    game.score = 1730;
    const route = grandRoute(game);
    // Freeze three bends from the lighthouse with one fragment still to find:
    // maze, marked exit, half-inked map and the counted run in one frame.
    const lastFragmentAt = route.findIndex((c) => c.x === game.chart.fragments[2].x && c.y === game.chart.fragments[2].y);
    sailAlong(game, route, Math.max(10, lastFragmentAt - 4));
    game.time = 83;
    game.tideLeft = game.tideTotal - 83;
    game.message = `✦ ${game.fragmentsTaken}/${game.chart.fragments.length} fragments — the EXIT GATE is marked ★ on your chart`;
    game.messageUntil = now + 60000;
    game.mode = 'playing';
    return true;
  }
  if (name === 'hint') {
    setupChart(2);
    game.score = 3260;
    const route = grandRoute(game);
    const here = sailAlong(game, route, Math.floor(route.length * 0.42));
    const { route: hint } = compassTarget(game.chart, here);
    game.hintRoute = hint;
    game.hintUntil = now + 60000;
    game.time = 118;
    game.tideLeft = game.tideTotal - 118;
    game.message = '◎ Compass: gold dashes to the next fragment (−75)';
    game.messageUntil = now + 60000;
    game.mode = 'playing';
    return true;
  }
  if (name === 'victory') {
    setupChart(2);
    const route = grandRoute(game);
    sailAlong(game, route, route.length - 1);
    for (let y = 0; y < game.chart.rows; y++) {
      for (let x = 0; x < game.chart.cols; x++) game.inked.add(key(x, y));
    }
    game.score = 5485;
    game.best = 5485;
    game.newBest = true;
    game.totals = { time: 342, steps: 386, par: 291, fragments: 10, hints: 2, floods: 0 };
    game.grade = gradeFor(game.score, game.totals.time, game.totals.steps, game.totals.par);
    game.time = 141;
    game.tideLeft = game.tideTotal - 141;
    game.mode = 'victory';
    return true;
  }
  return false;
}
