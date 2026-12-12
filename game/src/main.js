// Tidechart — The Flooded Atlas. Sail three flooded maze charts, gather the
// chart fragments that unlock each lighthouse exit gate, ink the map as you
// go, and beat the rising tide. Keyboard and mouse; no network, no library.
// The sources are plain scripts loaded in order by index.html (config,
// random, maze, pathfind, audio, input, render, shots, then this file), so
// the game plays from a static server or straight off the disk.


const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const game = {
  mode: 'title',
  seed: params.get('seed') || String(1000 + Math.floor(Math.random() * 9000)),
  tide: TIDES[1],
  chartIndex: 0,
  chart: null,
  nextChartName: '',
  player: { x: 0, y: 0, angle: 0, speed: 0, cellX: 0, cellY: 0 },
  inked: new Set(),
  trail: new Set(),
  fragmentsTaken: 0,
  time: 0,
  tideLeft: 0,
  tideTotal: 1,
  steps: 0,
  score: 0,
  chartScoreStart: 0,
  totals: { time: 0, steps: 0, par: 0, fragments: 0, hints: 0, floods: 0 },
  hintRoute: null,
  hintUntil: 0,
  autoRoute: null,
  message: '',
  messageUntil: 0,
  particles: [],
  wake: [],
  pointer: { x: -100, y: -100 },
  hoverCell: null,
  audio: new HarbourAudio(),
  best: loadBest(),
  newBest: false,
  grade: '',
  lastChart: null,
  whirlpoolReadyAt: 0,
  lockedReadyAt: 0,
  bumpReadyAt: 0,
  wakeReadyAt: 0,
};

function loadBest() {
  try { return Number(localStorage.getItem('tidechart-best')) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem('tidechart-best', String(value)); } catch { /* private mode */ }
}

function announce(message, now, holdMs = 3400) {
  game.message = message;
  game.messageUntil = now + holdMs;
  statusEl.textContent = message;
}

function setupChart(index) {
  game.chartIndex = index;
  const spec = CHARTS[index];
  game.chart = generateChart(spec, `${game.seed}-chart-${index}`);
  game.nextChartName = CHARTS[index + 1] ? CHARTS[index + 1].name.split(' — ')[0] : '';
  game.player.x = game.chart.start.x;
  game.player.y = game.chart.start.y;
  game.player.cellX = game.chart.start.x;
  game.player.cellY = game.chart.start.y;
  game.player.angle = -Math.PI / 2;
  game.player.speed = 0;
  game.inked = new Set();
  game.trail = new Set([key(game.chart.start.x, game.chart.start.y)]);
  inkAround(game.chart, game.inked, game.chart.start.x, game.chart.start.y, 2);
  game.fragmentsTaken = 0;
  game.time = 0;
  game.steps = 0;
  game.tideTotal = Math.round(spec.tideSeconds * game.tide.timeScale);
  game.tideLeft = game.tideTotal;
  game.hintRoute = null;
  game.autoRoute = null;
  game.particles = [];
  game.wake = [];
  game.chartScoreStart = game.score;
}

function startRun() {
  game.score = 0;
  game.totals = { time: 0, steps: 0, par: 0, fragments: 0, hints: 0, floods: 0 };
  game.newBest = false;
  setupChart(0);
  game.mode = 'playing';
  announce('✦ Gather 3 fragments, then sail for the lighthouse EXIT GATE', performance.now(), 4600);
}

function restartChart(now, flooded = false) {
  game.score = Math.max(0, game.chartScoreStart - (flooded ? SCORE.floodPenalty : 0));
  setupChart(game.chartIndex);
  game.mode = 'playing';
  announce(flooded ? 'A dry copy of the same maze — sail it smarter' : 'Chart restarted, fragments back in their hiding places', now);
}

function burst(cellX, cellY, color, count = 22, spread = 130) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * spread;
    game.particles.push({
      x: (cellX + 0.5) * CELL, y: (cellY + 0.5) * CELL,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      life: 1, decay: 0.9 + Math.random() * 0.9,
      size: 2 + Math.random() * 3.5, color,
    });
  }
}

function completeChart(now) {
  const tideBonus = Math.round(game.tideLeft * SCORE.perSecondLeft);
  const stepBonus = Math.max(0, Math.round(game.chart.parSteps * 1.5 - game.steps)) * 3;
  const gained = Math.round((SCORE.chartBase + tideBonus + stepBonus) * game.tide.scoreScale);
  game.score += gained;
  game.totals.time += game.time;
  game.totals.steps += game.steps;
  game.totals.par += game.chart.parSteps;
  game.totals.fragments += game.fragmentsTaken;
  game.lastChart = {
    name: game.chart.spec.name,
    time: game.time, steps: game.steps, par: game.chart.parSteps,
    fragments: game.fragmentsTaken, fragmentsTotal: game.chart.fragments.length,
    inkedPct: Math.round((game.inked.size / (game.chart.cols * game.chart.rows)) * 100),
    tideLeft: game.tideLeft, gained,
  };
  burst(game.chart.exit.x, game.chart.exit.y, '#f2b63c', 42, 190);
  burst(game.chart.exit.x, game.chart.exit.y, '#eaf6f2', 26, 140);
  if (game.chartIndex >= CHARTS.length - 1) {
    game.mode = 'victory';
    game.grade = gradeFor(game.score, game.totals.time, game.totals.steps, game.totals.par);
    game.newBest = game.score > game.best;
    if (game.newBest) { game.best = game.score; saveBest(game.best); }
    game.audio.victory();
    announce(`The Atlas is whole! Final score ${game.score}`, now, 6000);
  } else {
    game.mode = 'chartDone';
    game.audio.chartDone();
    announce(`Chart complete! +${gained} points`, now, 5000);
  }
}

function floodChart(now) {
  game.mode = 'flooded';
  game.totals.floods++;
  game.audio.flood();
  announce('The tide took the chart!', now, 5000);
}

function useCompass(now) {
  const here = { x: Math.round(game.player.x), y: Math.round(game.player.y) };
  const { target, route } = compassTarget(game.chart, here);
  if (!route) return;
  game.hintRoute = route;
  game.hintUntil = now + 5000;
  game.score = Math.max(0, game.score - SCORE.hintCost);
  game.totals.hints++;
  game.audio.hint();
  announce(target.kind === 'fragment'
    ? `◎ Compass: ${route.length - 1} bends to the next fragment (−${SCORE.hintCost})`
    : `◎ Compass: ${route.length - 1} bends to the EXIT GATE (−${SCORE.hintCost})`, now);
}

// Circle-versus-levee collision, one axis at a time so the boat slides
// along walls instead of sticking to them.
function collides(cx, cy) {
  const radius = 0.30;
  const x0 = Math.floor(cx - 1), x1 = Math.floor(cx + 1);
  const y0 = Math.floor(cy - 1), y1 = Math.floor(cy + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const cell = cellAt(game.chart, x, y);
      const walls = cell ? cell.walls : { n: true, e: true, s: true, w: true };
      const segments = [];
      if (walls.n) segments.push([x, y, x + 1, y]);
      if (walls.s) segments.push([x, y + 1, x + 1, y + 1]);
      if (walls.w) segments.push([x, y, x, y + 1]);
      if (walls.e) segments.push([x + 1, y, x + 1, y + 1]);
      for (const [ax, ay, bx, by] of segments) {
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy)));
        const nearX = ax + t * dx, nearY = ay + t * dy;
        if (Math.hypot(cx - nearX, cy - nearY) < radius) return true;
      }
    }
  }
  return false;
}

function moveBoat(dt, now, input) {
  let wishX = 0, wishY = 0;
  const dir = input.direction();
  if (dir.dx || dir.dy) {
    wishX = dir.dx; wishY = dir.dy;
    game.autoRoute = null;
  } else if (game.autoRoute && game.autoRoute.length) {
    const target = game.autoRoute[0];
    const dx = target.x - game.player.x;
    const dy = target.y - game.player.y;
    if (Math.hypot(dx, dy) < 0.08) {
      game.autoRoute.shift();
      if (!game.autoRoute.length) game.autoRoute = null;
    } else {
      wishX = dx; wishY = dy;
    }
  }
  const cellX = Math.round(game.player.x), cellY = Math.round(game.player.y);
  const onSandbar = game.chart.sandbars.has(key(cellX, cellY));
  let speed = input.fast ? 6.3 : 4.25;
  if (onSandbar) speed *= 0.52;
  const len = Math.hypot(wishX, wishY);
  let vx = 0, vy = 0;
  if (len > 0) { vx = (wishX / len) * speed; vy = (wishY / len) * speed; }
  const current = game.chart.currents.get(key(cellX, cellY));
  if (current) { vx += current.dx * 1.7; vy += current.dy * 1.7; }

  const startX = game.player.x, startY = game.player.y;
  const nextX = game.player.x + vx * dt;
  if (!collides(nextX + 0.5, game.player.y + 0.5)) game.player.x = nextX;
  const nextY = game.player.y + vy * dt;
  if (!collides(game.player.x + 0.5, nextY + 0.5)) game.player.y = nextY;

  const moved = Math.hypot(game.player.x - startX, game.player.y - startY);
  game.player.speed = dt > 0 ? moved / dt : 0;
  if (len > 0 && moved < speed * dt * 0.25 && now > game.bumpReadyAt) {
    game.audio.bump();
    game.bumpReadyAt = now + 450;
  }
  if (moved > 0.001) {
    const targetAngle = Math.atan2(game.player.y - startY, game.player.x - startX);
    let diff = targetAngle - game.player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    game.player.angle += diff * Math.min(1, dt * 10);
    if (now > game.wakeReadyAt) {
      game.wake.push({ x: (game.player.x + 0.5) * CELL, y: (game.player.y + 0.5) * CELL, life: 1 });
      game.wakeReadyAt = now + 160;
      if (game.player.speed > 2) game.audio.splash();
    }
  }

  const newCellX = Math.round(game.player.x), newCellY = Math.round(game.player.y);
  if (newCellX !== game.player.cellX || newCellY !== game.player.cellY) {
    game.player.cellX = newCellX;
    game.player.cellY = newCellY;
    game.steps++;
    game.trail.add(key(newCellX, newCellY));
    inkAround(game.chart, game.inked, newCellX, newCellY, 2);
  }
}

function checkPickups(now) {
  for (const fragment of game.chart.fragments) {
    if (fragment.taken) continue;
    if (Math.hypot(game.player.x - fragment.x, game.player.y - fragment.y) < 0.55) {
      fragment.taken = true;
      game.fragmentsTaken++;
      game.score += Math.round(SCORE.fragment * game.tide.scoreScale);
      burst(fragment.x, fragment.y, '#f2b63c', 26);
      if (game.fragmentsTaken >= game.chart.fragments.length) {
        game.audio.gateOpen();
        announce('✦ Every fragment found — the EXIT GATE is OPEN! Follow the ★', now, 5200);
      } else {
        game.audio.fragment();
        announce(`✦ Fragment ${game.fragmentsTaken}/${game.chart.fragments.length} — +${Math.round(SCORE.fragment * game.tide.scoreScale)}`, now);
      }
    }
  }
  if (now > game.whirlpoolReadyAt) {
    for (const pool of game.chart.whirlpools) {
      for (const [from, to] of [[pool.a, pool.b], [pool.b, pool.a]]) {
        if (Math.hypot(game.player.x - from.x, game.player.y - from.y) < 0.34) {
          burst(from.x, from.y, '#bfe8ef', 24);
          game.player.x = to.x;
          game.player.y = to.y;
          game.player.cellX = to.x;
          game.player.cellY = to.y;
          game.steps++;
          game.trail.add(key(to.x, to.y));
          inkAround(game.chart, game.inked, to.x, to.y, 2);
          game.autoRoute = null;
          game.whirlpoolReadyAt = now + 1600;
          burst(to.x, to.y, '#bfe8ef', 24);
          game.audio.whirlpool();
          announce('◎ The whirlpool traded you across the chart!', now);
          return;
        }
      }
    }
  }
  const exitDist = Math.hypot(game.player.x - game.chart.exit.x, game.player.y - game.chart.exit.y);
  if (exitDist < 0.48) {
    if (game.fragmentsTaken >= game.chart.fragments.length) {
      completeChart(now);
    } else if (now > game.lockedReadyAt) {
      game.audio.locked();
      game.lockedReadyAt = now + 2600;
      const left = game.chart.fragments.length - game.fragmentsTaken;
      announce(`🔒 The gate is locked — ${left} fragment${left > 1 ? 's' : ''} still hiding in the maze`, now);
    }
  }
}

function handleButton(id, now) {
  game.audio.ensure();
  game.audio.click();
  if (id.startsWith('tide:')) {
    game.tide = TIDES.find((t) => t.id === id.slice(5)) || game.tide;
    setupChart(game.chartIndex);
  } else if (id === 'start') startRun();
  else if (id === 'sound') announce(game.audio.toggleMute() ? 'Sound off' : 'Sound on', now, 1500);
  else if (id === 'hint' && game.mode === 'playing') useCompass(now);
  else if (id === 'pause') game.mode = game.mode === 'paused' ? 'playing' : 'paused';
  else if (id === 'resume') game.mode = 'playing';
  else if (id === 'quit') { game.score = 0; setupChart(0); game.mode = 'title'; }
  else if (id === 'restart') restartChart(now);
  else if (id === 'next') { setupChart(game.chartIndex + 1); game.mode = 'playing'; announce(`${game.chart.spec.name} — ${game.chart.fragments.length} fragments hide here`, now, 4600); }
  else if (id === 'retry') restartChart(now, true);
  else if (id === 'again') { game.seed = String(1000 + Math.floor(Math.random() * 9000)); startRun(); }
}

function handleKeys(input, now) {
  if (input.takePress('KeyM')) { game.audio.ensure(); announce(game.audio.toggleMute() ? 'Sound off' : 'Sound on', now, 1500); }
  const confirm = input.takePress('Enter') || (game.mode !== 'playing' && input.takePress('Space'));
  if (game.mode === 'title') {
    if (input.takePress('Digit1')) handleButton('tide:calm', now);
    if (input.takePress('Digit2')) handleButton('tide:brisk', now);
    if (input.takePress('Digit3')) handleButton('tide:storm', now);
    if (confirm) { game.audio.ensure(); startRun(); }
  } else if (game.mode === 'playing') {
    if (input.takePress('Space')) useCompass(now);
    if (input.takePress('KeyP') || input.takePress('Escape')) game.mode = 'paused';
    if (input.takePress('KeyR')) restartChart(now);
  } else if (game.mode === 'paused') {
    if (confirm || input.takePress('KeyP') || input.takePress('Escape')) game.mode = 'playing';
    if (input.takePress('KeyR')) restartChart(now);
  } else if (game.mode === 'chartDone' && confirm) handleButton('next', now);
  else if (game.mode === 'flooded' && confirm) handleButton('retry', now);
  else if (game.mode === 'victory' && confirm) handleButton('again', now);
}

const input = new Input(canvas, VIEW);
setupChart(0);
if (params.get('shot')) applyShot(game, params.get('shot'), setupChart, performance.now());

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.pointer = input.pointer;
  handleKeys(input, now);

  for (const click of input.takeClicks()) {
    game.audio.ensure();
    const button = layoutButtons(game).find((b) => pointInRect(click.x, click.y, b));
    if (button) { handleButton(button.id, now); continue; }
    if (game.mode === 'playing' && click.x < VIEW.width - 308 && click.y > 64) {
      const cell = screenToCell(game, click.x, click.y);
      if (cell) {
        const route = findRoute(game.chart, { x: Math.round(game.player.x), y: Math.round(game.player.y) }, cell);
        if (route && route.length > 1) {
          game.autoRoute = route.slice(1);
          announce(`⛵ Auto-sailing ${route.length - 1} bends — any key takes the helm`, now, 2200);
        }
      }
    }
  }
  game.hoverCell = game.mode === 'playing' && input.pointer.x < VIEW.width - 308 && input.pointer.y > 64
    ? screenToCell(game, input.pointer.x, input.pointer.y) : null;

  if (game.mode === 'playing') {
    game.time += dt;
    game.tideLeft -= dt;
    if (game.tideLeft <= 0) { game.tideLeft = 0; floodChart(now); }
    else {
      moveBoat(dt, now, input);
      checkPickups(now);
    }
  }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= p.decay * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const puff of game.wake) puff.life -= dt * 0.55;
  game.wake = game.wake.filter((puff) => puff.life > 0);

  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
  drawScene(ctx, game, now);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
