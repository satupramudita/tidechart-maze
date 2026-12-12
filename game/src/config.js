// Tidechart tuning: the three charts, the three tides, and the ink-and-water palette.

const VIEW = { width: 1280, height: 720 };
const HUD_H = 64;
const PANEL_W = 308;
const CELL = 46;

const CHARTS = [
  {
    name: 'Chart I — Gullwater Reach',
    cols: 17, rows: 12, braid: 0.10, fragments: 3,
    currents: 4, whirlpools: 0, sandbars: 3, tideSeconds: 150,
    water: '#146b7d', deep: '#0d4a5e', wall: '#e8d9ae', wallEdge: '#b89b5e',
  },
  {
    name: 'Chart II — The Sunken Ledger',
    cols: 21, rows: 14, braid: 0.14, fragments: 3,
    currents: 7, whirlpools: 1, sandbars: 6, tideSeconds: 185,
    water: '#175f74', deep: '#0a3d52', wall: '#e3cf9d', wallEdge: '#a8894f',
  },
  {
    name: 'Chart III — Stormglass Deep',
    cols: 25, rows: 16, braid: 0.18, fragments: 4,
    currents: 10, whirlpools: 2, sandbars: 9, tideSeconds: 225,
    water: '#123f63', deep: '#082a47', wall: '#dcc491', wallEdge: '#97783f',
  },
];

const TIDES = [
  { id: 'calm', label: 'Calm tide', timeScale: 1.45, scoreScale: 0.8, blurb: 'more time, gentler score' },
  { id: 'brisk', label: 'Brisk tide', timeScale: 1.0, scoreScale: 1.0, blurb: 'the chart as drawn' },
  { id: 'storm', label: 'Storm tide', timeScale: 0.72, scoreScale: 1.5, blurb: 'the water hurries, score ×1.5' },
];

const INK = {
  parchment: '#f3e5c3',
  parchmentDark: '#e2cd9c',
  ink: '#26343c',
  inkSoft: '#52626a',
  gold: '#f2b63c',
  goldDeep: '#c77f16',
  coral: '#e0654a',
  foam: '#eaf6f2',
  panel: '#102f3d',
  panelLine: '#2b5a6b',
};

const SCORE = {
  fragment: 250,
  chartBase: 600,
  perSecondLeft: 6,
  perStepOverPar: 4,
  hintCost: 75,
  floodPenalty: 300,
};

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function gradeFor(score, totalSeconds, totalSteps, parSteps) {
  const efficiency = parSteps > 0 ? parSteps / Math.max(parSteps, totalSteps) : 1;
  if (score >= 5200 && efficiency > 0.72) return 'S — Master Cartographer';
  if (score >= 4200) return 'A — First Navigator';
  if (score >= 3200) return 'B — Chartwright';
  if (score >= 2200) return 'C — Tide Runner';
  return 'D — Still Afloat';
}
