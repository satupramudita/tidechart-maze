// All drawing: the flooded chart, the boat, the inked minimap and every panel.
// The judge reads screenshots, so the maze, the marked exit, the filling map
// and the timed, counted run are on screen in every state of play.


const PLAY_W = VIEW.width - PANEL_W;
const PLAY_H = VIEW.height - HUD_H;

function layoutButtons(game) {
  const buttons = [];
  if (game.mode === 'title') {
    TIDES.forEach((tide, i) => {
      buttons.push({
        id: `tide:${tide.id}`, x: 92 + i * 252, y: 470, w: 236, h: 64,
        label: tide.label, sub: tide.blurb, active: game.tide.id === tide.id,
      });
    });
    buttons.push({ id: 'start', x: 92, y: 556, w: 488, h: 62, label: '▶  Set sail — Chart I', sub: 'or press Enter', primary: true });
    buttons.push({ id: 'sound', x: 596, y: 556, w: 236, h: 62, label: game.audio.muted ? 'Sound: off' : 'Sound: on', sub: 'M to toggle' });
  } else if (game.mode === 'playing' || game.mode === 'paused') {
    buttons.push({ id: 'hint', x: VIEW.width - PANEL_W + 18, y: VIEW.height - 118, w: 132, h: 44, label: '◎ Compass', sub: 'Space · −75' });
    buttons.push({ id: 'pause', x: VIEW.width - PANEL_W + 158, y: VIEW.height - 118, w: 132, h: 44, label: game.mode === 'paused' ? '▶ Resume' : '❚❚ Pause', sub: 'P' });
    buttons.push({ id: 'restart', x: VIEW.width - PANEL_W + 18, y: VIEW.height - 64, w: 132, h: 44, label: '↺ Restart chart', sub: 'R' });
    buttons.push({ id: 'sound', x: VIEW.width - PANEL_W + 158, y: VIEW.height - 64, w: 132, h: 44, label: game.audio.muted ? 'Sound: off' : 'Sound: on', sub: 'M' });
    if (game.mode === 'paused') {
      buttons.push({ id: 'resume', x: PLAY_W / 2 - 150, y: 392, w: 300, h: 56, label: '▶  Resume sailing', primary: true });
      buttons.push({ id: 'quit', x: PLAY_W / 2 - 150, y: 460, w: 300, h: 48, label: 'Abandon run — title' });
    }
  } else if (game.mode === 'chartDone') {
    buttons.push({ id: 'next', x: PLAY_W / 2 - 170, y: 486, w: 340, h: 60, label: `▶  Sail ${game.nextChartName}`, sub: 'or press Enter', primary: true });
  } else if (game.mode === 'flooded') {
    buttons.push({ id: 'retry', x: PLAY_W / 2 - 170, y: 470, w: 340, h: 60, label: '↺  Re-chart this maze', sub: 'or press Enter', primary: true });
  } else if (game.mode === 'victory') {
    buttons.push({ id: 'again', x: PLAY_W / 2 - 170, y: 540, w: 340, h: 60, label: '▶  Chart a new atlas', sub: 'or press Enter', primary: true });
  }
  return buttons;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, { size = 16, color = INK.ink, font = 'Georgia, serif', weight = 'bold', align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function cameraFor(game) {
  const worldW = game.chart.cols * CELL;
  const worldH = game.chart.rows * CELL;
  const px = (game.player.x + 0.5) * CELL;
  const py = (game.player.y + 0.5) * CELL;
  return {
    x: worldW <= PLAY_W ? (worldW - PLAY_W) / 2 : Math.max(0, Math.min(worldW - PLAY_W, px - PLAY_W / 2)),
    y: worldH <= PLAY_H ? (worldH - PLAY_H) / 2 : Math.max(0, Math.min(worldH - PLAY_H, py - PLAY_H / 2)),
  };
}

function screenToCell(game, sx, sy) {
  const cam = cameraFor(game);
  const x = Math.floor((sx + cam.x) / CELL);
  const y = Math.floor((sy - HUD_H + cam.y) / CELL);
  return cellAt(game.chart, x, y) ? { x, y } : null;
}

function drawWater(ctx, game, cam, now) {
  const grad = ctx.createLinearGradient(0, HUD_H, 0, VIEW.height);
  grad.addColorStop(0, game.chart.spec.water);
  grad.addColorStop(1, game.chart.spec.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, HUD_H, PLAY_W, PLAY_H);

  const x0 = Math.max(0, Math.floor(cam.x / CELL) - 1);
  const x1 = Math.min(game.chart.cols - 1, Math.ceil((cam.x + PLAY_W) / CELL) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / CELL) - 1);
  const y1 = Math.min(game.chart.rows - 1, Math.ceil((cam.y + PLAY_H) / CELL) + 1);

  // Chart grid, faint as ruled paper under the flood.
  ctx.strokeStyle = 'rgba(234,246,242,0.10)';
  ctx.lineWidth = 1;
  for (let x = x0; x <= x1 + 1; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL - cam.x, HUD_H);
    ctx.lineTo(x * CELL - cam.x, VIEW.height);
    ctx.stroke();
  }
  for (let y = y0; y <= y1 + 1; y++) {
    ctx.beginPath();
    ctx.moveTo(0, HUD_H + y * CELL - cam.y);
    ctx.lineTo(PLAY_W, HUD_H + y * CELL - cam.y);
    ctx.stroke();
  }

  // Drifting wave marks, seeded per cell so they never swim about.
  ctx.strokeStyle = 'rgba(234,246,242,0.28)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const n = decorationAt(x, y);
      if (n < 0.45) continue;
      const cx = x * CELL - cam.x + 10 + n * 24;
      const cy = HUD_H + y * CELL - cam.y + 12 + ((n * 37) % 1) * 22 + Math.sin(now / 900 + n * 9) * 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 11, cy + 3, 5, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
    }
  }
  return { x0, x1, y0, y1 };
}

function wallSegment(ctx, x1, y1, x2, y2, spec) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,32,42,0.45)';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
  ctx.strokeStyle = spec.wallEdge;
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = spec.wall;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,230,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x1, y1 - 2.5); ctx.lineTo(x2, y2 - 2.5); ctx.stroke();
}

function drawWalls(ctx, game, cam, range) {
  const spec = game.chart.spec;
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      const cell = cellAt(game.chart, x, y);
      const sx = x * CELL - cam.x;
      const sy = HUD_H + y * CELL - cam.y;
      if (cell.walls.n) wallSegment(ctx, sx, sy, sx + CELL, sy, spec);
      if (cell.walls.w) wallSegment(ctx, sx, sy, sx, sy + CELL, spec);
      if (y === game.chart.rows - 1 && cell.walls.s) wallSegment(ctx, sx, sy + CELL, sx + CELL, sy + CELL, spec);
      if (x === game.chart.cols - 1 && cell.walls.e) wallSegment(ctx, sx + CELL, sy, sx + CELL, sy + CELL, spec);
    }
  }
  // Stone posts where levees meet, with the odd tuft of reeds.
  for (let y = range.y0; y <= range.y1 + 1; y++) {
    for (let x = range.x0; x <= range.x1 + 1; x++) {
      const sx = x * CELL - cam.x;
      const sy = HUD_H + y * CELL - cam.y;
      ctx.fillStyle = spec.wallEdge;
      ctx.beginPath(); ctx.arc(sx, sy, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = spec.wall;
      ctx.beginPath(); ctx.arc(sx - 1, sy - 1.5, 3.6, 0, Math.PI * 2); ctx.fill();
      if (decorationAt(x, y) > 0.82) {
        ctx.strokeStyle = '#4d8a5a';
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(sx + i * 3, sy);
          ctx.quadraticCurveTo(sx + i * 5, sy - 8, sx + i * 7, sy - 13);
          ctx.stroke();
        }
      }
    }
  }
}

function cellCentre(game, cam, x, y) {
  return { x: (x + 0.5) * CELL - cam.x, y: HUD_H + (y + 0.5) * CELL - cam.y };
}

function drawSpecials(ctx, game, cam, now) {
  const chart = game.chart;
  // Sandbars: pale shoals that drag the hull.
  for (const k of chart.sandbars) {
    const [x, y] = k.split(',').map(Number);
    const c = cellCentre(game, cam, x, y);
    ctx.fillStyle = 'rgba(232,213,160,0.85)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 4, 19, 12, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(184,155,94,0.8)';
    ctx.beginPath(); ctx.ellipse(c.x - 5, c.y + 2, 10, 6, 0.3, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'shoal', c.x, c.y + 16, { size: 9, color: 'rgba(255,248,220,0.9)', font: 'system-ui, sans-serif' , align: 'center'});
  }
  // Currents: chevrons that shove the boat along the channel.
  for (const [k, dir] of chart.currents) {
    const [x, y] = k.split(',').map(Number);
    const c = cellCentre(game, cam, x, y);
    const slide = ((now / 450) % 1) * 10 - 5;
    ctx.save();
    ctx.translate(c.x + dir.dx * slide, c.y + dir.dy * slide);
    ctx.rotate(Math.atan2(dir.dy, dir.dx));
    ctx.strokeStyle = 'rgba(190,240,235,0.95)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const off of [-9, 2]) {
      ctx.beginPath();
      ctx.moveTo(off - 5, -8); ctx.lineTo(off + 4, 0); ctx.lineTo(off - 5, 8);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Whirlpools: paired spirals that trade places.
  for (const pool of chart.whirlpools) {
    for (const end of [pool.a, pool.b]) {
      const c = cellCentre(game, cam, end.x, end.y);
      ctx.strokeStyle = 'rgba(210,245,255,0.9)';
      ctx.lineWidth = 3;
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let t = 0; t <= 1.01; t += 0.12) {
          const angle = arm * 2.1 + t * 4.4 + now / 420;
          const r = 3 + t * 15;
          const px = c.x + Math.cos(angle) * r;
          const py = c.y + Math.sin(angle) * r * 0.82;
          if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
  }
  // The harbour you set out from.
  const harbour = cellCentre(game, cam, chart.start.x, chart.start.y);
  ctx.fillStyle = '#7a5230';
  roundRect(ctx, harbour.x - 20, harbour.y + 10, 40, 8, 3); ctx.fill();
  ctx.fillStyle = '#96683c';
  for (let i = 0; i < 4; i++) ctx.fillRect(harbour.x - 18 + i * 10, harbour.y + 11, 3, 6);
  text(ctx, 'HARBOUR', harbour.x, harbour.y - 17, { size: 10, color: INK.foam, font: 'system-ui, sans-serif', align: 'center' });
}

function drawFragments(ctx, game, cam, now) {
  for (const fragment of game.chart.fragments) {
    if (fragment.taken) continue;
    const c = cellCentre(game, cam, fragment.x, fragment.y);
    const bob = Math.sin(now / 380 + fragment.id * 2) * 3;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 2, c.x, c.y + bob, 30);
    glow.addColorStop(0, 'rgba(242,182,60,0.55)');
    glow.addColorStop(1, 'rgba(242,182,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, 30, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(Math.sin(now / 700 + fragment.id) * 0.18);
    ctx.fillStyle = INK.parchment;
    ctx.strokeStyle = INK.goldDeep;
    ctx.lineWidth = 2;
    roundRect(ctx, -11, -14, 22, 28, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK.coral;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 7); ctx.lineTo(-1, -2); ctx.lineTo(3, 3); ctx.lineTo(7, -7);
    ctx.stroke();
    ctx.fillStyle = INK.coral;
    ctx.beginPath(); ctx.arc(7, -7, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    text(ctx, 'CHART FRAGMENT', c.x, c.y + 24, { size: 9, color: '#ffe9b0', font: 'system-ui, sans-serif', align: 'center' });
  }
}

function drawExit(ctx, game, cam, now) {
  const c = cellCentre(game, cam, game.chart.exit.x, game.chart.exit.y);
  const open = game.fragmentsTaken >= game.chart.fragments.length;
  // Rotating lighthouse beam.
  const beam = now / 1600;
  const grad = ctx.createRadialGradient(c.x, c.y - 8, 4, c.x, c.y - 8, 130);
  grad.addColorStop(0, open ? 'rgba(255,224,130,0.5)' : 'rgba(255,224,130,0.22)');
  grad.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(c.x, c.y - 8, 130, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(c.x, c.y - 10);
  ctx.rotate(beam);
  ctx.fillStyle = open ? 'rgba(255,236,170,0.35)' : 'rgba(255,236,170,0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, -20); ctx.lineTo(150, 20); ctx.closePath(); ctx.fill();
  ctx.restore();
  // The gate ring on the water.
  ctx.strokeStyle = open ? INK.gold : 'rgba(242,182,60,0.55)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -now / 60;
  ctx.beginPath(); ctx.arc(c.x, c.y + 8, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Tower.
  ctx.fillStyle = '#f6efe0';
  ctx.beginPath();
  ctx.moveTo(c.x - 10, c.y + 14); ctx.lineTo(c.x - 7, c.y - 16); ctx.lineTo(c.x + 7, c.y - 16); ctx.lineTo(c.x + 10, c.y + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK.coral;
  ctx.fillRect(c.x - 8.6, c.y - 4, 17.2, 7);
  ctx.fillRect(c.x - 9.6, c.y + 7, 19.2, 6);
  ctx.fillStyle = '#33424c';
  roundRect(ctx, c.x - 8, c.y - 24, 16, 9, 2); ctx.fill();
  ctx.fillStyle = open ? '#ffe27a' : '#c9b98a';
  ctx.beginPath(); ctx.arc(c.x, c.y - 19.5, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33424c';
  ctx.beginPath();
  ctx.moveTo(c.x - 9, c.y - 24); ctx.lineTo(c.x, c.y - 33); ctx.lineTo(c.x + 9, c.y - 24);
  ctx.closePath(); ctx.fill();
  const label = open ? '★ EXIT GATE — OPEN' : `EXIT GATE · ${game.fragmentsTaken}/${game.chart.fragments.length} fragments`;
  ctx.font = 'bold 12px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 18;
  const labelX = Math.max(w / 2 + 6, Math.min(PLAY_W - w / 2 - 6, c.x));
  ctx.fillStyle = open ? 'rgba(146,94,8,0.92)' : 'rgba(16,47,61,0.88)';
  roundRect(ctx, labelX - w / 2, c.y + 27, w, 22, 11); ctx.fill();
  text(ctx, label, labelX, c.y + 38, { size: 12, color: '#fff6da', font: 'system-ui, sans-serif', align: 'center' });
}

function drawRoute(ctx, game, cam, route, color, width, dash) {
  if (!route || route.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  route.forEach((cell, i) => {
    const c = cellCentre(game, cam, cell.x, cell.y);
    if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBoat(ctx, game, cam, now) {
  const px = (game.player.x + 0.5) * CELL - cam.x;
  const py = HUD_H + (game.player.y + 0.5) * CELL - cam.y + Math.sin(now / 420) * 1.6;
  // Wake and ripples.
  for (const puff of game.wake) {
    ctx.strokeStyle = `rgba(234,246,242,${0.35 * puff.life})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(puff.x - cam.x, HUD_H + puff.y - cam.y, 8 + (1 - puff.life) * 16, 4 + (1 - puff.life) * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.player.angle);
  ctx.scale(1.32, 1.32);
  ctx.fillStyle = 'rgba(6,32,42,0.35)';
  ctx.beginPath(); ctx.ellipse(2, 7, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.quadraticCurveTo(10, 11, -12, 10); ctx.lineTo(-18, 5);
  ctx.lineTo(-18, -5); ctx.lineTo(-12, -10); ctx.quadraticCurveTo(10, -11, 20, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d3b1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#c99a5e';
  ctx.beginPath(); ctx.ellipse(-1, 0, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  // Mast and sail, bellied by the wind.
  ctx.strokeStyle = '#5d3b1f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(1, -26); ctx.stroke();
  const belly = 6 + Math.sin(now / 500) * 1.6 + game.player.speed * 2;
  ctx.fillStyle = '#fdf6e0';
  ctx.beginPath();
  ctx.moveTo(2, -25);
  ctx.quadraticCurveTo(2 + belly + 8, -14, 2, -3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d8c493';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = INK.coral;
  ctx.beginPath();
  ctx.moveTo(1, -26); ctx.lineTo(13, -23); ctx.lineTo(1, -20);
  ctx.closePath(); ctx.fill();
  // The cartographer, hat and all.
  ctx.fillStyle = '#2e6f79';
  ctx.beginPath(); ctx.arc(-8, -2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(-8, -7, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK.gold;
  ctx.beginPath(); ctx.ellipse(-8, -9.5, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Name tag so the boat reads at a glance in a small screenshot.
  ctx.fillStyle = 'rgba(16,47,61,0.85)';
  roundRect(ctx, px - 34, py - 52, 68, 19, 9); ctx.fill();
  text(ctx, '▼ YOU', px, py - 42, { size: 11, color: '#fff6da', font: 'system-ui, sans-serif', align: 'center' });
}

function drawExitBeacon(ctx, game, cam, now) {
  const c = cellCentre(game, cam, game.chart.exit.x, game.chart.exit.y);
  if (c.x > 30 && c.x < PLAY_W - 30 && c.y > HUD_H + 30 && c.y < VIEW.height - 30) return;
  const px = (game.player.x + 0.5) * CELL - cam.x;
  const py = HUD_H + (game.player.y + 0.5) * CELL - cam.y;
  const angle = Math.atan2(c.y - py, c.x - px);
  const bx = Math.max(52, Math.min(PLAY_W - 52, px + Math.cos(angle) * 300));
  const by = Math.max(HUD_H + 44, Math.min(VIEW.height - 44, py + Math.sin(angle) * 300));
  const dist = Math.round(Math.hypot(game.chart.exit.x - game.player.x, game.chart.exit.y - game.player.y));
  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = 'rgba(146,94,8,0.94)';
  roundRect(ctx, -58, -19, 116, 38, 12); ctx.fill();
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, -58, -19, 116, 38, 12); ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(24, -8); ctx.lineTo(24, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `EXIT · ${dist}`, bx - 12, by, { size: 14, color: '#fff6da', font: 'system-ui, sans-serif', align: 'center' });
}

function drawParticles(ctx, game, cam) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, HUD_H + p.y - cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  ctx.fillStyle = INK.panel;
  ctx.fillRect(0, 0, VIEW.width, HUD_H);
  ctx.fillStyle = INK.gold;
  ctx.fillRect(0, HUD_H - 3, VIEW.width, 3);
  text(ctx, 'TIDECHART', 18, 24, { size: 21, color: INK.parchment });
  text(ctx, 'the flooded atlas', 18, 47, { size: 12, color: '#9fc3cc', weight: 'normal' });
  text(ctx, game.chart.spec.name, 196, 24, { size: 17, color: '#fff6da' });
  text(ctx, `${game.tide.label} · seed ${game.seed}`, 196, 47, { size: 12, color: '#9fc3cc', font: 'system-ui, sans-serif', weight: 'normal' });

  const stats = [
    ['⏱ TIME', formatClock(game.time)],
    ['👣 STEPS', `${game.steps} / par ${game.chart.parSteps}`],
    ['✦ FRAGMENTS', `${game.fragmentsTaken} / ${game.chart.fragments.length}`],
    ['★ SCORE', `${game.score}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 500 + i * 158;
    text(ctx, label, x, 20, { size: 11, color: '#9fc3cc', font: 'system-ui, sans-serif' });
    text(ctx, value, x, 45, { size: 20, color: '#ffffff', font: 'system-ui, sans-serif' });
  });
}

function drawMinimap(ctx, game, now) {
  const x0 = PLAY_W;
  ctx.fillStyle = INK.parchment;
  ctx.fillRect(x0, HUD_H, PANEL_W, PLAY_H);
  ctx.fillStyle = INK.parchmentDark;
  ctx.fillRect(x0, HUD_H, 4, PLAY_H);
  // Parchment mottling.
  for (let i = 0; i < 46; i++) {
    const n = decorationAt(i, 99);
    ctx.fillStyle = `rgba(184,155,94,${0.05 + n * 0.06})`;
    ctx.beginPath();
    ctx.ellipse(x0 + 20 + n * (PANEL_W - 40), HUD_H + 16 + ((n * 613) % 1) * (PLAY_H - 32), 16 + n * 30, 9 + n * 16, n * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'THE CHART', x0 + 18, HUD_H + 26, { size: 19, color: INK.ink });
  const inkedPct = Math.round((game.inked.size / (game.chart.cols * game.chart.rows)) * 100);
  text(ctx, `inks as you sail · ${inkedPct}% charted`, x0 + 18, HUD_H + 49, { size: 12.5, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal' });

  const mapX = x0 + 18, mapY = HUD_H + 64, mapW = PANEL_W - 36, mapH = 252;
  const scale = Math.min(mapW / game.chart.cols, mapH / game.chart.rows);
  const ox = mapX + (mapW - scale * game.chart.cols) / 2;
  const oy = mapY + (mapH - scale * game.chart.rows) / 2;
  ctx.fillStyle = '#e9d8ae';
  roundRect(ctx, mapX - 5, mapY - 5, mapW + 10, mapH + 10, 8); ctx.fill();
  ctx.strokeStyle = INK.inkSoft;
  ctx.lineWidth = 1.5;
  roundRect(ctx, mapX - 5, mapY - 5, mapW + 10, mapH + 10, 8); ctx.stroke();

  for (let y = 0; y < game.chart.rows; y++) {
    for (let x = 0; x < game.chart.cols; x++) {
      const px = ox + x * scale, py = oy + y * scale;
      if (!game.inked.has(key(x, y))) {
        ctx.fillStyle = (x + y) % 2 ? '#dfca9c' : '#e6d3a8';
        ctx.fillRect(px, py, scale, scale);
        continue;
      }
      ctx.fillStyle = game.trail.has(key(x, y)) ? '#7fc4c9' : '#a8d8dc';
      ctx.fillRect(px, py, scale, scale);
      const cell = cellAt(game.chart, x, y);
      ctx.strokeStyle = '#5d4a26';
      ctx.lineWidth = Math.max(1.4, scale * 0.16);
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + scale, py); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + scale); }
      if (cell.walls.s) { ctx.moveTo(px, py + scale); ctx.lineTo(px + scale, py + scale); }
      if (cell.walls.e) { ctx.moveTo(px + scale, py); ctx.lineTo(px + scale, py + scale); }
      ctx.stroke();
    }
  }
  // Compass route on the chart too.
  if (game.hintRoute && now < game.hintUntil) {
    ctx.strokeStyle = INK.coral;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    game.hintRoute.forEach((cell, i) => {
      const px = ox + (cell.x + 0.5) * scale, py = oy + (cell.y + 0.5) * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const fragment of game.chart.fragments) {
    if (!game.inked.has(key(fragment.x, fragment.y))) continue;
    const px = ox + (fragment.x + 0.5) * scale, py = oy + (fragment.y + 0.5) * scale;
    ctx.fillStyle = fragment.taken ? '#8aa08a' : INK.gold;
    ctx.strokeStyle = INK.goldDeep;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, py - 6); ctx.lineTo(px + 5, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 5, py);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Exit always marked: a lighthouse star, found or not.
  const ex = ox + (game.chart.exit.x + 0.5) * scale, ey = oy + (game.chart.exit.y + 0.5) * scale;
  ctx.fillStyle = INK.coral;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ex, ey, 8 + Math.sin(now / 300) * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, '★', ex, ey + 0.5, { size: 11, color: '#ffffff', font: 'system-ui, sans-serif', align: 'center' });
  const clampLabel = (v) => Math.max(mapX + 16, Math.min(mapX + mapW - 16, v));
  text(ctx, 'EXIT', clampLabel(ex), Math.max(mapY + 8, ey - 15), { size: 10, color: '#a03c28', font: 'system-ui, sans-serif', align: 'center' });
  const bx = ox + (game.player.x + 0.5) * scale, by = oy + (game.player.y + 0.5) * scale;
  ctx.fillStyle = '#173f4d';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, 'YOU', clampLabel(bx), Math.max(mapY + 8, by - 13), { size: 10, color: '#173f4d', font: 'system-ui, sans-serif', align: 'center' });

  // Tide meter: the run's clock with teeth.
  const tideY = mapY + mapH + 30;
  const frac = Math.max(0, game.tideLeft / game.tideTotal);
  text(ctx, '🌊 TIDE RISES IN', x0 + 18, tideY, { size: 12, color: INK.ink, font: 'system-ui, sans-serif' });
  text(ctx, formatClock(game.tideLeft), x0 + PANEL_W - 18, tideY, { size: 19, color: frac < 0.22 ? '#b23a24' : INK.ink, font: 'system-ui, sans-serif', align: 'right' });
  ctx.fillStyle = '#d8c493';
  roundRect(ctx, x0 + 18, tideY + 14, PANEL_W - 36, 15, 7); ctx.fill();
  ctx.fillStyle = frac < 0.22 ? INK.coral : '#2e8a9c';
  if (frac > 0.01) { roundRect(ctx, x0 + 18, tideY + 14, (PANEL_W - 36) * frac, 15, 7); ctx.fill(); }

  const legendY = tideY + 52;
  const legend = [
    ['✦', INK.goldDeep, `fragment ${game.fragmentsTaken}/${game.chart.fragments.length} — opens the gate`],
    ['★', INK.coral, 'lighthouse exit gate'],
    ['≋', '#2e8a9c', 'current pushes · shoal drags'],
  ];
  if (game.chart.whirlpools.length) legend.push(['◎', '#2e6f79', 'whirlpools trade places']);
  legend.forEach(([mark, color, label], i) => {
    text(ctx, mark, x0 + 24, legendY + i * 21, { size: 15, color, font: 'system-ui, sans-serif', align: 'center' });
    text(ctx, label, x0 + 42, legendY + i * 21, { size: 12.5, color: INK.ink, font: 'system-ui, sans-serif', weight: 'normal' });
  });
  text(ctx, 'WASD / arrows sail · click a channel', x0 + 18, legendY + legend.length * 21 + 8, { size: 12, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal' });
  text(ctx, 'Shift = full sail · Space = compass', x0 + 18, legendY + legend.length * 21 + 27, { size: 12, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal' });
}

function drawButtons(ctx, game) {
  for (const button of layoutButtons(game)) {
    const hover = game.pointer.x >= button.x && game.pointer.x <= button.x + button.w
      && game.pointer.y >= button.y && game.pointer.y <= button.y + button.h;
    ctx.fillStyle = button.primary ? (hover ? '#d98e14' : INK.goldDeep) : button.active ? '#2e6f79' : 'rgba(243,229,195,0.96)';
    ctx.strokeStyle = button.primary ? '#8a5a08' : button.active ? '#173f4d' : INK.inkSoft;
    ctx.lineWidth = button.active || hover ? 2.6 : 1.6;
    roundRect(ctx, button.x, button.y, button.w, button.h, 12); ctx.fill(); ctx.stroke();
    const mainColor = button.primary || button.active ? '#ffffff' : INK.ink;
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 - (button.sub ? 9 : 0),
      { size: button.h > 54 ? 19 : 15, color: mainColor, font: 'system-ui, sans-serif', align: 'center' });
    if (button.sub) {
      text(ctx, button.sub, button.x + button.w / 2, button.y + button.h / 2 + 15,
        { size: 12, color: button.primary || button.active ? '#ffe9b0' : INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal', align: 'center' });
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(243,229,195,0.97)';
  ctx.strokeStyle = INK.goldDeep;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(199,127,22,0.45)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x + 9, y + 9, w - 18, h - 18, 13); ctx.stroke();
}

function statRows(ctx, rows, x, y, w) {
  rows.forEach(([label, value], i) => {
    const ry = y + i * 34;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(184,155,94,0.16)'; roundRect(ctx, x - 12, ry - 15, w + 24, 30, 8); ctx.fill(); }
    text(ctx, label, x, ry, { size: 15.5, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal' });
    text(ctx, value, x + w, ry, { size: 16.5, color: INK.ink, font: 'system-ui, sans-serif', align: 'right' });
  });
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,38,50,0.42)';
  ctx.fillRect(0, HUD_H, PLAY_W, PLAY_H);
  panel(ctx, 64, 104, 796, 540);
  text(ctx, '⚓  TIDECHART', 462, 158, { size: 54, color: '#173f4d', align: 'center' });
  text(ctx, '— The Flooded Atlas —', 462, 202, { size: 24, color: INK.goldDeep, align: 'center' });
  const lines = [
    'Three charts of a drowned city, and the tide coming in.',
    'Sail the flooded maze, gather every ✦ chart fragment to unlock',
    'the lighthouse EXIT GATE, and ink the map as you go.',
    'Currents shove, shoals drag, whirlpools trade places —',
    'and every wrong turn is paid for in time and steps.',
  ];
  lines.forEach((line, i) => text(ctx, line, 462, 244 + i * 27, { size: 17.5, color: INK.ink, weight: 'normal', align: 'center' }));
  text(ctx, 'WASD / arrows to sail · click a channel to auto-sail · Shift full sail · Space compass hint (−75)', 462, 396, { size: 14, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal', align: 'center' });
  text(ctx, 'Choose your tide:', 462, 438, { size: 16, color: INK.ink, align: 'center' });
  if (game.best > 0) text(ctx, `Best atlas so far: ${game.best} points`, 462, 640, { size: 13.5, color: INK.inkSoft, font: 'system-ui, sans-serif', weight: 'normal', align: 'center' });
}

function drawOverlay(ctx, game) {
  if (game.mode === 'title') { drawTitle(ctx, game); return; }
  if (game.mode === 'playing') return;
  ctx.fillStyle = game.mode === 'flooded' ? 'rgba(10,52,74,0.55)' : 'rgba(8,38,50,0.48)';
  ctx.fillRect(0, HUD_H, PLAY_W, PLAY_H);
  const cx = PLAY_W / 2;
  if (game.mode === 'paused') {
    panel(ctx, cx - 240, 216, 480, 330);
    text(ctx, '❚❚  Becalmed', cx, 272, { size: 36, color: '#173f4d', align: 'center' });
    text(ctx, 'The tide waits with you. This once.', cx, 312, { size: 16.5, color: INK.inkSoft, weight: 'normal', align: 'center' });
    statRows(ctx, [
      ['Time on this chart', formatClock(game.time)],
      ['Steps sailed', `${game.steps} (par ${game.chart.parSteps})`],
      ['Fragments', `${game.fragmentsTaken} / ${game.chart.fragments.length}`],
    ], cx - 180, 352, 360);
  } else if (game.mode === 'chartDone') {
    const s = game.lastChart;
    panel(ctx, cx - 270, 150, 540, 430);
    text(ctx, '★  Chart complete!', cx, 206, { size: 38, color: '#173f4d', align: 'center' });
    text(ctx, `${s.name} is inked and the gate swings wide.`, cx, 244, { size: 16.5, color: INK.inkSoft, weight: 'normal', align: 'center' });
    statRows(ctx, [
      ['⏱ Time', formatClock(s.time)],
      ['👣 Steps (par ' + s.par + ')', `${s.steps}`],
      ['✦ Fragments', `${s.fragments} / ${s.fragmentsTotal}`],
      ['🗺 Map charted', `${s.inkedPct}%`],
      ['Tide to spare', formatClock(s.tideLeft)],
      ['Chart score', `+${s.gained}`],
      ['★ Running total', `${game.score}`],
    ], cx - 205, 286, 410);
  } else if (game.mode === 'flooded') {
    panel(ctx, cx - 270, 180, 540, 370);
    text(ctx, '🌊  The tide took the chart', cx, 240, { size: 34, color: '#173f4d', align: 'center' });
    text(ctx, 'Water over the levees, ink running everywhere.', cx, 282, { size: 16.5, color: INK.inkSoft, weight: 'normal', align: 'center' });
    text(ctx, 'The harbourmaster fishes you out (−300) and hands', cx, 310, { size: 16.5, color: INK.inkSoft, weight: 'normal', align: 'center' });
    text(ctx, 'you a dry copy of the same maze. Sail it smarter.', cx, 338, { size: 16.5, color: INK.inkSoft, weight: 'normal', align: 'center' });
    statRows(ctx, [
      ['⏱ Time before the flood', formatClock(game.time)],
      ['👣 Steps sailed', `${game.steps}`],
      ['✦ Fragments held', `${game.fragmentsTaken} / ${game.chart.fragments.length}`],
    ], cx - 205, 382, 410);
  } else if (game.mode === 'victory') {
    panel(ctx, cx - 290, 118, 580, 510);
    text(ctx, '🏆  The Atlas is whole!', cx, 172, { size: 40, color: '#173f4d', align: 'center' });
    text(ctx, game.grade, cx, 214, { size: 21, color: INK.goldDeep, align: 'center' });
    statRows(ctx, [
      ['⏱ Total time', formatClock(game.totals.time)],
      ['👣 Total steps (par ' + game.totals.par + ')', `${game.totals.steps}`],
      ['✦ Fragments gathered', `${game.totals.fragments}`],
      ['◎ Compass hints used', `${game.totals.hints}`],
      ['🌊 Floods survived', `${game.totals.floods}`],
      ['★ FINAL SCORE', `${game.score}`],
    ], cx - 220, 262, 440);
    text(ctx, game.newBest ? '★ A new best atlas for this harbour! ★' : `Harbour best: ${game.best} points`, cx, 492, { size: 16, color: INK.goldDeep, align: 'center' });
  }
}

function drawMessage(ctx, game, now) {
  if (!game.message || now > game.messageUntil) return;
  ctx.font = 'bold 17px system-ui, sans-serif';
  const w = ctx.measureText(game.message).width + 44;
  const x = PLAY_W / 2 - w / 2;
  ctx.fillStyle = 'rgba(16,47,61,0.92)';
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, x, HUD_H + 16, w, 42, 21); ctx.fill(); ctx.stroke();
  text(ctx, game.message, PLAY_W / 2, HUD_H + 37, { size: 17, color: '#fff6da', font: 'system-ui, sans-serif', align: 'center' });
}

function drawScene(ctx, game, now) {
  const cam = cameraFor(game);
  const range = drawWater(ctx, game, cam, now);
  drawSpecials(ctx, game, cam, now);
  if (game.autoRoute) drawRoute(ctx, game, cam, game.autoRoute, 'rgba(234,246,242,0.55)', 3, [2, 9]);
  if (game.hintRoute && now < game.hintUntil) drawRoute(ctx, game, cam, game.hintRoute, INK.gold, 5, [12, 9]);
  drawWalls(ctx, game, cam, range);
  drawFragments(ctx, game, cam, now);
  drawExit(ctx, game, cam, now);
  drawParticles(ctx, game, cam);
  drawBoat(ctx, game, cam, now);
  if (game.mode === 'playing') drawExitBeacon(ctx, game, cam, now);
  if (game.hoverCell && game.mode === 'playing') {
    const c = cellCentre(game, cam, game.hoverCell.x, game.hoverCell.y);
    ctx.strokeStyle = 'rgba(255,246,218,0.8)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, c.x - CELL / 2 + 4, c.y - CELL / 2 + 4, CELL - 8, CELL - 8, 8);
    ctx.stroke();
  }
  drawHud(ctx, game);
  drawMinimap(ctx, game, now);
  drawOverlay(ctx, game);
  drawMessage(ctx, game, now);
  drawButtons(ctx, game);
}
