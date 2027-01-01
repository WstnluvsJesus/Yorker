'use strict';
/* ============================================================
   YORKER — an arcade cricket game
   Time your shots. Bowl express yorkers. Chase totals.
   ============================================================ */

const $ = s => document.querySelector(s);
const $on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/* ---------------- WebGL 3D Engine (Three.js) ----------------
   The Three.js renderer is loaded by webgl-threejs-boot.js as an optional upgrade.
   If it fails (offline, no WebGL), the game falls back to the 2D canvas renderer. */
// (initialised in webglStart(), called by the boot script when Three.js is ready)
let useWebGL = true; // user-facing toggle

/* ---------------- audio ---------------- */
let AC = null, soundOn = true;
function ensureAudio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
  if (AC && AC.state === 'suspended') AC.resume();
}
function tone(f, dur, type = 'square', g = 0.05, when = 0, slide = 0) {
  if (!soundOn || !AC) return;
  const t0 = AC.currentTime + when;
  const o = AC.createOscillator(), gn = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  gn.gain.setValueAtTime(g, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn).connect(AC.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, g = 0.08, when = 0, fc = 1200) {
  if (!soundOn || !AC) return;
  const t0 = AC.currentTime + when;
  const len = Math.max(1, Math.floor(AC.sampleRate * dur));
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const flt = AC.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = fc;
  const gn = AC.createGain(); gn.gain.value = g;
  src.connect(flt).connect(gn).connect(AC.destination);
  src.start(t0);
}
const sfx = {
  tap: () => tone(660, 0.05, 'square', 0.03),
  lock: () => { tone(440, 0.07, 'square', 0.045); tone(880, 0.09, 'square', 0.04, 0.06); },
  swing: () => noise(0.12, 0.05, 0, 2400),
  crack: () => { tone(180, 0.08, 'square', 0.09, 0, -80); noise(0.09, 0.1, 0, 3000); },
  four: () => { sfx.crack(); tone(523, 0.1, 'square', 0.05, 0.1); tone(784, 0.14, 'square', 0.05, 0.2); },
  six: () => { sfx.crack(); tone(523, 0.09, 'square', 0.05, 0.1); tone(659, 0.09, 'square', 0.05, 0.19); tone(880, 0.2, 'square', 0.06, 0.28); },
  wicket: () => { tone(300, 0.18, 'sawtooth', 0.07, 0, -180); noise(0.2, 0.09, 0, 900); },
  dot: () => tone(220, 0.06, 'sine', 0.03),
  crowd: () => noise(0.7, 0.05, 0, 700),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.05, i * 0.13)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.04, i * 0.16)); },
};

/* ---------------- teams ----------------
   24 clubs across three divisions (8 per division). Your season and cup run
   are played inside your division, so every club has a real fixture list.   */
const DIVISIONS = [
  { id: 'premier', name: 'Premier Division', short: 'Premier' },
  { id: 'championship', name: 'Championship', short: 'Championship' },
  { id: 'league', name: 'League Division', short: 'League' },
];
const TEAMS = [
  // ---- Premier Division ----
  { name: 'Kingsbridge Royals', short: 'KGR', city: 'Kingsbridge', color: '#7b5cff', strength: 5, division: 'premier' },
  { name: 'Saltmarsh Sharks', short: 'SSH', city: 'Saltmarsh', color: '#2f9ddb', strength: 4, division: 'premier' },
  { name: 'Redgum Rulers', short: 'RRR', city: 'Redgum Plains', color: '#e0533d', strength: 4, division: 'premier' },
  { name: 'Harbour City Harriers', short: 'HCH', city: 'Harbour City', color: '#2fbf71', strength: 4, division: 'premier' },
  { name: 'Goldengate Gladiators', short: 'GLD', city: 'Goldengate', color: '#f0a01e', strength: 5, division: 'premier' },
  { name: 'Ironport Invincibles', short: 'IRI', city: 'Ironport', color: '#c94f3d', strength: 4, division: 'premier' },
  { name: 'Silverpine Sentinels', short: 'SIL', city: 'Silverpine', color: '#9aa7b5', strength: 4, division: 'premier' },
  { name: 'Blackwater Bandits', short: 'BLK', city: 'Blackwater', color: '#5c6f8a', strength: 4, division: 'premier' },
  // ---- Championship ----
  { name: 'Northern Nomads', short: 'NNM', city: 'Northgate', color: '#c9c2b4', strength: 3, division: 'championship' },
  { name: 'Coral Bay Crushers', short: 'CBC', city: 'Coral Bay', color: '#ff7a6b', strength: 3, division: 'championship' },
  { name: 'Highfield Howlers', short: 'HIF', city: 'Highfield', color: '#8e6bd8', strength: 3, division: 'championship' },
  { name: 'Lakeside Lancers', short: 'LKL', city: 'Lakeside', color: '#3b82c4', strength: 3, division: 'championship' },
  { name: 'Sandstone Scorpions', short: 'SND', city: 'Sandstone', color: '#d98c3a', strength: 3, division: 'championship' },
  { name: 'Mistvale Marauders', short: 'MTV', city: 'Mistvale', color: '#6f8fa8', strength: 3, division: 'championship' },
  { name: 'Thistledown Thunder', short: 'TDT', city: 'Thistledown', color: '#a3c94a', strength: 3, division: 'championship' },
  { name: 'Copperfield Chargers', short: 'CPF', city: 'Copperfield', color: '#c05a2b', strength: 3, division: 'championship' },
  // ---- League Division ----
  { name: 'Copper Coast Comets', short: 'CCC', city: 'Copper Coast', color: '#e8a33d', strength: 2, division: 'league' },
  { name: 'Willowmere Whalers', short: 'WWW', city: 'Willowmere', color: '#5cc8c2', strength: 2, division: 'league' },
  { name: 'Stonfield Strikers', short: 'STS', city: 'Stonfield', color: '#d459a0', strength: 2, division: 'league' },
  { name: 'Briarwood Badgers', short: 'BRW', city: 'Briarwood', color: '#8b5e3c', strength: 2, division: 'league' },
  { name: 'Foxglove Foxes', short: 'FXG', city: 'Foxglove', color: '#e07b39', strength: 2, division: 'league' },
  { name: 'Pebblebrook Pythons', short: 'PBP', city: 'Pebblebrook', color: '#6ba368', strength: 2, division: 'league' },
  { name: 'Duskwood Dragons', short: 'DWD', city: 'Duskwood', color: '#b04ac9', strength: 1, division: 'league' },
  { name: 'Emberlyn Eagles', short: 'EMB', city: 'Emberlyn', color: '#e6c34a', strength: 1, division: 'league' },
];
function divisionOf(team) { return DIVISIONS.find(d => d.id === team.division) || DIVISIONS[0]; }
function teamsInDivision(team) { return TEAMS.filter(t => t.division === team.division); }
const FIRST = ['Arjun', 'Dev', 'Marcus', 'Liam', 'Kofi', 'Tomas', 'Ravi', 'Jamal', 'Otis', 'Peri', 'Sani', 'Alexi', 'Bo', 'Cyrus', 'Dunstan', 'Elji', 'Farid', 'Ghar', 'Hobi', 'Ines', 'Jonah', 'Kirk', 'Luca', 'Maddox', 'Nels', 'Oswin', 'Petar', 'Quill', 'Rasmus', 'Sven', 'Titan', 'Ugo', 'Viggo', 'Wes', 'Xander', 'Yves', 'Zeke', 'Adeel', 'Bodhi', 'Cato', 'Dax', 'Emeka', 'Flynn', 'Gideon', 'Hari', 'Ivo', 'Jomo', 'Kiran', 'Lars', 'Milo', 'Nico', 'Omar', 'Pax', 'Rico', 'Soren', 'Tariq', 'Umar', 'Vihaan', 'Wiley', 'Yusuf', 'Zain', 'Arlo', 'Bram', 'Cruz', 'Dorian', 'Eli', 'Finn', 'Gray', 'Hugo', 'Ike', 'Jude'];
const LAST = ['Abara', 'Bandari', 'Chalk', 'Duran', 'Echo', 'Fenwick', 'Grewal', 'Hollow', 'Ibsen', 'Jhaira', 'Kalu', 'Lindqvist', 'Moss', 'Nkosi', 'Oduya', 'Prater', 'Quane', 'Rasheed', 'Stodd', 'Tamaru', 'Ubald', 'Varga', 'Wolfe', 'Younus', 'Zara', 'Ashby', 'Bramwell', 'Castell', 'Dunmore', 'Ellery', 'Fairfax', 'Garrow', 'Huxley', 'Irvine', 'Jessop', 'Kettle', 'Larkin', 'Merrick', 'Norbury', 'Osprey', 'Pendle', 'Quillan', 'Redmayne', 'Selby', 'Trelawny', 'Underhill', 'Voss', 'Whitlock', 'Yarrow', 'Zephyr'];
TEAMS.forEach((t, ti) => {
  t.roster = [];
  const used = new Set();
  while (t.roster.length < 8) {
    const n = pick(FIRST) + ' ' + pick(LAST);
    if (used.has(n)) continue;
    used.add(n);
    t.roster.push({ name: n, skill: clamp(42 + t.strength * 5.5 + ri(-4, 4), 28, 88) });
  }
});

/* ---------------- uniforms ---------------- */
const KIT_COLORS = ['#7b5cff', '#2f9ddb', '#e0533d', '#2fbf71', '#c9c2b4', '#e8a33d', '#5cc8c2', '#d459a0', '#d7fe43', '#f3f6f8', '#1b2a3d', '#8a4dff'];
const DEFAULT_KITS = TEAMS.map(t => t.color);
function loadKits() {
  try { return JSON.parse(localStorage.getItem('yorker.kits.v1')) || {}; } catch (e) { return {}; }
}
function applyKits() {
  const kits = loadKits();
  TEAMS.forEach((t, i) => { t.kit = kits[t.short] || DEFAULT_KITS[i]; });
}
function saveKit(team, color) {
  const kits = loadKits();
  kits[team.short] = color;
  try { localStorage.setItem('yorker.kits.v1', JSON.stringify(kits)); } catch (e) { }
  applyKits();
}
applyKits();

/* ---------------- career stats (per player, all modes) ---------------- */
const STAT_KEYS = ['matches', 'runs', 'balls', 'fours', 'sixes', 'outs', 'highest', 'overs', 'runsConceded', 'wickets', 'bestBowling', 'fifties', 'hundreds', 'ducks', 'mans', 'sixBest', 'wktHauls'];
function emptyStats() { const s = {}; STAT_KEYS.forEach(k => s[k] = 0); return s; }
let career = null;
function loadCareer() {
  try { career = JSON.parse(localStorage.getItem('yorker.career.v1')) || {}; } catch (e) { career = {}; }
  STAT_KEYS.forEach(k => { if (typeof career[k] !== 'number') career[k] = 0; });
}
function saveCareer() { try { localStorage.setItem('yorker.career.v1', JSON.stringify(career)); } catch (e) { } }
loadCareer();

/* ---------------- trophies ---------------- */
function loadTrophies() {
  try { return JSON.parse(localStorage.getItem('yorker.trophies.v1')) || []; } catch (e) { return []; }
}
function addTrophy(name, date) {
  const tr = loadTrophies();
  tr.push({ name, date: date || new Date().toISOString().slice(0, 10) });
  try { localStorage.setItem('yorker.trophies.v1', JSON.stringify(tr)); } catch (e) { }
}

/* ---------------- config / app state ---------------- */
const S = {
  difficulty: 'pro',
  overs: 10,
  human: null, ai: null,
  first: 'bat',
  pickState: 0,
  pickMode: 'exhibition', // 'exhibition' | 'tournament' | 'season' | 'career' | 'online'
  camera: 'top', // 'top' | '3d'
  teamFilter: 'all',
  teamSearch: '',
};
const TIMING = {
  casual: { window: 120, perfect: 45, meterHalf: 0.10, aiSigma: 170 },
  pro: { window: 80, perfect: 28, meterHalf: 0.075, aiSigma: 130 },
  legend: { window: 55, perfect: 18, meterHalf: 0.055, aiSigma: 95 },
};
const SHOTS = [
  { id: 'drive', label: 'Drive', key: '1' },
  { id: 'flick', label: 'Flick', key: '2' },
  { id: 'pull', label: 'Pull', key: '3' },
  { id: 'cut', label: 'Cut', key: '4' },
  { id: 'sweep', label: 'Sweep', key: '5' },
  { id: 'slog', label: 'Slog', key: '6' },
  { id: 'uppercut', label: 'Uppercut', key: '7' },
  { id: 'leave', label: 'Leave', key: '8' },
];
const DELIVERY_PLANS = [
  { id: 'fast', label: 'Fast' },
  { id: 'swing', label: 'Swing' },
  { id: 'spin', label: 'Spin' },
  { id: 'bouncer', label: 'Bouncer' },
  { id: 'slower', label: 'Slower ball' },
  { id: 'cutter', label: 'Cutter' },
];

/* ---------------- achievements ---------------- */
const ACHIEVEMENTS = [
  { id: 'debut', name: 'First over', desc: 'Finish your first match.' },
  { id: 'century', name: 'Big Hundred', desc: 'Score a century in one innings.' },
  { id: 'fifty', name: 'Half Ton', desc: 'Score 50 or more in one innings.' },
  { id: 'sixhammer', name: 'Six Hammer', desc: 'Hit 4 sixes in one match.' },
  { id: 'fivefer', name: 'Five-for', desc: 'Take 5 wickets in one innings.' },
  { id: 'hatrick', name: 'Hat-trick!', desc: 'Three wickets in three consecutive balls.' },
  { id: 'wall', name: 'The Wall', desc: 'Defend a total without losing a wicket.' },
  { id: 'superover', name: 'Over and Out', desc: 'Take a wicket with every ball of an over (6+ balls).' },
  { id: 'drswin', name: 'Pavilion Point', desc: 'Win a DRS review as the batter.' },
  { id: 'drslose', name: 'Lucky Umpire', desc: 'Lose a DRS review.' },
  { id: 'chase', name: 'Cold Blooded', desc: 'Win a chase with 1 ball to spare.' },
  { id: 'defend', name: 'Goal Stand', desc: 'Defend a total by 5 runs or fewer.' },
  { id: 'trophy1', name: 'First Title', desc: 'Win a tournament.' },
  { id: 'trophy3', name: ' dynasty', desc: 'Win 3 tournaments.' },
  { id: 'season1', name: 'League Champions', desc: 'Win a season.' },
  { id: 'duck', name: 'Duck', desc: 'Get out for 0. It happens to everyone.' },
];
function loadAchievements() {
  try { return JSON.parse(localStorage.getItem('yorker.ach.v1')) || {}; } catch (e) { return {}; }
}
function unlockAchievement(id) {
  const a = loadAchievements();
  if (a[id]) return;
  const def = ACHIEVEMENTS.find(x => x.id === id);
  if (!def) return;
  a[id] = Date.now();
  try { localStorage.setItem('yorker.ach.v1', JSON.stringify(a)); } catch (e) { }
  toast('🏅 ' + def.name, def.desc);
}

/* kit swatches on the team picker */
function renderKitRow() {
  const row = $('#kit-row'), box = $('#kit-swatches');
  if (!row || !box) return;
  const show = !!(S.human);
  row.classList.toggle('hidden', !show);
  if (!show) { box.innerHTML = ''; return; }
  box.innerHTML = '';
  KIT_COLORS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'swatch' + (S.human.kit === c ? ' sel' : '');
    b.style.background = c;
    b.title = c;
    b.onclick = () => { ensureAudio(); sfx.tap(); saveKit(S.human, c); renderKitRow(); renderTeamGrid(); };
    box.appendChild(b);
  });
}
function toast(title, sub) {
  const box = $('#toasts');
  if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = title + (sub ? `<small>${sub}</small>` : '');
  box.appendChild(t);
  setTimeout(() => t.classList.add('fade'), 3600);
  setTimeout(() => t.remove(), 4300);
}

/* ---------------- game state ---------------- */
let G = null;

/* match context: 'exhibition' | 'tournament' | 'season' */
function newMatchContext() {
  return { mode: 'exhibition', onEnd: null };
}

function newInnings(batTeam, bowlTeam, target) {
  const batRoster = batTeam.roster.map(p => ({ name: p.name, skill: p.skill, runs: 0, balls: 0, fours: 0, sixes: 0, out: null, form: 0 }));
  return {
    bat: batTeam, bowl: bowlTeam, target: target || null,
    runs: 0, wkts: 0, legal: 0,
    roster: batRoster, nextBat: 2,
    striker: batRoster[0], nonstriker: batRoster[1] || null,
    bowler: null, bowlerStats: {},
    recent: [],
    humanBats: batTeam === S.human,
    drsLeft: 1, drsUsedThisInnings: false,
    sixesThisMatch: 0,
    lastBalls: [], // for hat-trick detection: 'W' or anything else
    overWkts: [], // wickets per over this innings
    statsSnapshot: {}, // career deltas keyed by player name
  };
}

function startMatch() {
  const human = S.human, ai = S.ai;
  G = {
    ctx: newMatchContext(),
    paused: false,
    phase: 'idle', deadline: 0,
    inningsNo: 0, firstInnings: null, innings: null,
    recentComm: [],
    swung: false, swingErr: null, leaveIntent: false,
    aiSwingAt: null, aiShot: null, lastShot: null,
    del: null, hitTime: 0, releaseTime: 0,
    bannerUntil: 0,
    particles: [],
    fielders: makeFielders(),
    bowlerY: 40,
    ballAnim: null,
    stumpsBroken: false,
    plan: 'fast',
    shot: 'drive',
    inningsStarted: false,
    drsPending: null, // outcome waiting for a DRS decision
    meterZone: 0.5, meterStart: 0, lineAcc: 1, lenAcc: 1, lenT: 0.6, lineOff: 0, loose: false,
    planHistory: [], // last N delivery plans used (AI adaptation)
    aiKnowsPlan: false,
  };
  // toss / first innings
  let humanBatsFirst;
  if (S.first === 'bat') humanBatsFirst = true;
  else if (S.first === 'bowl') humanBatsFirst = false;
  else humanBatsFirst = Math.random() < 0.5;

  showScreen('screen-game');
  if (S.first === 'toss') {
    const humanWon = Math.random() < 0.5;
    if (humanWon) {
      overlay('You won the toss!', 'Bat or bowl?', [
        { label: 'Bat first', cls: 'btn-primary', fn: () => { hideOverlay(); beginInnings(true); } },
        { label: 'Bowl first', fn: () => { hideOverlay(); beginInnings(false); } },
      ]);
      G.paused = true;
      return;
    } else {
      const aiBats = Math.random() < 0.6;
      overlay(ai.name + ' won the toss', aiBats ? 'They chose to bat.' : 'They chose to bowl.', [
        { label: 'OK', cls: 'btn-primary', fn: () => { hideOverlay(); beginInnings(!aiBats); } },
      ]);
      G.paused = true;
      return;
    }
  }
  beginInnings(humanBatsFirst);
}

function beginInnings(humanBatsFirst) {
  if (G.inningsStarted) return; // only one innings per match
  G.inningsStarted = true;
  const inn = newInnings(
    humanBatsFirst ? S.human : S.ai,
    humanBatsFirst ? S.ai : S.human
  );
  G.innings = inn;
  G.inningsNo = (G.inningsNo || 0) + 1;
  if (G.inningsNo === 1) G.firstInnings = inn;
  // set bowler
  if (inn.humanBats) {
    // AI bowls — pick a bowler from their roster each over
    inn.bowler = { name: pick(inn.bowl.roster).name, you: false };
  } else {
    inn.bowler = { name: 'You', you: true, skill: 62 };
  }
  inn.bowlerStats[inn.bowler.name] = { balls: 0, runs: 0, wkt: 0 };
  G.phase = 'idle';
  G.deadline = performance.now() + 900;
  pushComm(inn.humanBats
    ? `First innings — you are batting. ${inn.bowl.name} to bowl.`
    : `First innings — ${inn.bat.name} batting. You have the ball.`);
  updateHUD();
  buildChips();
}

/* ---------------- field / rendering constants ---------------- */
const W = 960, H = 600;
const PITCH_X = 480;
const BAT_Y = 478;         // striker hit plane
const STUMP_BAT_Y = 486;   // striker stumps
const STUMP_BOWL_Y = 116;  // bowler stumps
const RELEASE = { x: PITCH_X, y: 104 };
const FIELDER_SPOTS = [
  [250, 150, 'point'], [710, 150, 'cover'], [150, 330, 'deep cover'], [810, 330, 'deep point'],
  [330, 470, 'long off'], [630, 470, 'long on'], [480, 170, 'mid-off'], [200, 210, 'square'], [760, 210, 'midwicket'],
];
// fixed actors around the stumps (world coords relative to the pitch centre line)
const END_STRIKER = { x: 0, y: 486 };
const END_BOWLER = { x: 20, y: 148 };
const KEEPER_POS = { x: 6, y: 520 };
const SLIP_POS = { x: 42, y: 530 };
const UMPIRE_POS = { x: 30, y: 92 };
// fielding sets — the AI captain switches between these over by over
const FIELD_SETS = {
  attacking: [
    [330, 170, 'point'], [640, 165, 'cover'], [450, 225, 'mid-off'], [515, 230, 'mid-on'],
    [310, 320, 'square leg'], [655, 320, 'midwicket'], [310, 440, 'short fine'], [670, 440, 'deep cover'], [480, 120, 'straight'],
  ],
  balanced: FIELDER_SPOTS,
  defensive: [
    [190, 150, 'deep point'], [770, 150, 'deep cover'], [130, 300, 'deep square leg'], [830, 300, 'deep midwicket'],
    [330, 490, 'long off'], [630, 490, 'long on'], [480, 120, 'straight'], [230, 430, 'fine leg'], [730, 430, 'third man'],
  ],
};
function applyFieldSet(name) {
  const set = FIELD_SETS[name] || FIELD_SETS.balanced;
  if (!G) return;
  G.fieldSet = name;
  G.fielders.forEach((f, i) => {
    const [x, y, nm] = set[i];
    f.hx = x; f.hy = y; f.nm = nm;
    // let them jog to the new positions (they'll snap at the next ball)
  });
}
function chooseFieldSet() {
  const inn = G.innings;
  if (!inn || !inn.humanBats) return 'balanced'; // your own field
  const st = inn.striker;
  const oversLeft = S.overs - Math.floor(inn.legal / 6);
  if (oversLeft <= 2) return 'defensive';           // death overs: protect the boundary
  if (st.form >= 6 || st.runs >= 25) return 'defensive'; // batter going well: spread the field
  if (st.balls <= 4) return 'attacking';           // new batter: catchers in
  return 'balanced';
}
function makeFielders() {
  return FIELDER_SPOTS.map(([x, y, nm]) => ({ x, y, hx: x, hy: y, tx: x, ty: y, nm }));
}
// when a new over starts, the AI captain re-sets the field based on match state
function resetFielders(inn) {
  if (!G) return;
  G.fielders.forEach(f => { f.x = f.hx; f.y = f.hy; f.tx = f.hx; f.ty = f.hy; });
}
function yOfT(t) { return 110 + t * (STUMP_BAT_Y - 110); }
const RELEASE_Z = 52; // world px above ground at the bowler's hand (~2.7m)
// height of the ball above the ground during the delivery, p = 0..1.15 across the whole flight
function deliveryHeight(d, p) {
  if (!d) return 0;
  if (p <= 0.55) {
    const u = clamp(p / 0.55, 0, 1);
    return RELEASE_Z * (1 - Math.pow(u, 1.35));
  }
  const u = clamp((p - 0.55) / 0.45, 0, 1.25);
  const b = d.bounce || 0;
  return b * Math.sin(Math.min(1, u) * Math.PI * 0.62) + (u > 1 ? -(u - 1) * 12 : 0);
}
function lenClass(t) {
  if (t > 1.0) return 'fulltoss';
  if (t >= 0.86) return 'yorker';
  if (t >= 0.68) return 'full';
  if (t >= 0.5) return 'good';
  if (t >= 0.42) return 'short';
  return 'bouncer';
}
const LEN_LABEL = { yorker: 'YORKER', full: 'FULL', good: 'GOOD', short: 'SHORT', fulltoss: 'FULL TOSS', bouncer: 'BOUNCER' };
function lengthFromMeter(zone) {
  if (G && G.plan === 'bouncer') return 0.32 + zone * 0.09;
  return 0.32 + zone * 0.66;
}

/* ---------------- delivery construction ---------------- */
function buildAIDelivery(inn) {
  const strength = inn.bowl.strength;
  const type = pick(['fast', 'fast', 'swing', 'spin', 'bouncer', 'slower']);
  const skill = clamp(45 + strength * 5 + ri(-4, 4), 30, 85);
  const spread = (86 - skill) * 1.1; // px sigma for line
  let t = rand(0.48, 0.88);
  let loose = false;
  const r = Math.random();
  if (r < 0.07) { t = rand(1.0, 1.08); loose = true; }        // full toss
  else if (r < 0.16) { t = rand(0.34, 0.47); }                 // short
  else if (r < 0.3) { t = rand(0.88, 0.98); }                  // yorker-ish
  else if (r < 0.38 && type === 'bouncer') { t = rand(0.32, 0.41); } // short-pitched bouncer
  const lineOff = clamp(gauss() * spread * 0.5, -80, 80);
  return makeDelivery(type, t, lineOff, loose);
}
function makeDelivery(type, t, lineOff, loose) {
  let speedKph, tFlight, drift, swingX = 0;
  switch (type) {
    case 'fast': speedKph = ri(138, 149); tFlight = 640; drift = gauss() * 8; break;
    case 'swing': speedKph = ri(126, 140); tFlight = 700; drift = gauss() * 8; swingX = gauss() * 26; break;
    case 'spin': speedKph = ri(82, 96); tFlight = 820; drift = gauss() * 34; break;
    case 'bouncer': speedKph = ri(134, 146); tFlight = 650; drift = gauss() * 7; break;
    case 'slower': speedKph = ri(96, 112); tFlight = 780; drift = gauss() * 12; break;
    case 'cutter': speedKph = ri(112, 128); tFlight = 720; drift = gauss() * 24; break;
    default: speedKph = ri(120, 140); tFlight = 700; drift = gauss() * 10;
  }
  // a bouncer is short-pitched; a fuller length cannot rise like one
  if (type === 'bouncer') t = clamp(t, 0.32, 0.41);
  const px = PITCH_X + lineOff;
  const py = yOfT(clamp(t, 0.3, 1.1));
  const endX = px + drift;
  const hitsStumps = Math.abs(endX - PITCH_X) < 20 && t >= 0.5 && t <= 1.0;
  // rebound height after pitching depends on length (in world px; 19px ≈ 1m)
  const lc = loose && t > 1.0 ? 'fulltoss' : lenClass(t);
  let bounce = 26;
  if (lc === 'bouncer') bounce = 66;
  else if (lc === 'short') bounce = 46;
  else if (lc === 'good') bounce = 30;
  else if (lc === 'full') bounce = 16;
  else if (lc === 'yorker') bounce = 9;
  else if (lc === 'fulltoss') bounce = 0;
  return {
    type, speedKph, tFlight, t: clamp(t, 0.3, 1.1), loose,
    lineOff, drift, swingX, px, py, endX, bounce,
    lengthClass: lc,
    hitsStumps,
    wide: Math.abs(endX - PITCH_X) > 62,
  };
}

/* ---------------- outcome resolution ---------------- */
function shotFit(shot, del) {
  const L = del.lengthClass;
  const full = L === 'full' || L === 'yorker' || L === 'fulltoss';
  const short = L === 'short';
  const bouncer = L === 'bouncer';
  switch (shot) {
    case 'drive': return full ? 0.12 : L === 'good' ? 0.04 : bouncer ? -0.2 : -0.12;
    case 'flick': return full ? 0.12 : bouncer ? -0.08 : -0.10;
    case 'pull': return short ? 0.12 : bouncer ? 0.06 : -0.12;
    case 'cut': return short ? 0.10 : bouncer ? -0.06 : -0.12;
    case 'sweep': return (full ? 0.10 : -0.06) + (del.type === 'spin' ? 0.06 : 0);
    case 'slog': return short ? 0.04 : bouncer ? 0.08 : 0;
    case 'uppercut': return bouncer ? 0.16 : short ? 0.02 : -0.18;
  }
  return 0;
}
function shotAngle(shot) {
  // 0deg = straight up the ground (toward bowler). Negative = leg side (screen-left), positive = off (screen-right)
  switch (shot) {
    case 'drive': return rand(-16, 16);
    case 'flick': return rand(-70, -42);
    case 'pull': return rand(-105, -68);
    case 'cut': return rand(64, 96);
    case 'sweep': return rand(-140, -110);
    case 'slog': return rand(-85, 85);
    case 'uppercut': return rand(-120, -95);
  }
  return 0;
}
// distance from the batter to the boundary rope along a unit direction (dirX, dirY) in screen space
function boundaryAlong(dirX, dirY) {
  // start at batter (480, 470); ellipse centre (480,300), radii (452, 278)
  let lo = 0, hi = 900;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const x = PITCH_X + dirX * mid, y = (BAT_Y - 8) + dirY * mid;
    const ox = (x - 480) / 452, oy = (y - 300) / 278;
    if (ox * ox + oy * oy < 1) lo = mid; else hi = mid;
  }
  return lo;
}
function resolveBall(shot, errMs, del, batSkill, isHuman, form) {
  const T = TIMING[S.difficulty];
  if (shot === 'leave') {
    if (del.hitsStumps && Math.random() < 0.5) return { kind: 'wicket', runs: 0, text: 'Bowled! He left the straight one and his stumps are shattered.', symbol: 'W' };
    return { kind: 'dot', runs: 0, text: 'Leaves it outside the off stump. No shot offered.', symbol: '•', beat: true };
  }
  const err = errMs == null ? 9999 : Math.abs(errMs);
  const q = clamp(1 - err / T.window, 0, 1);
  const fit = shotFit(shot, del);
  // form: 0..10 — a batter in form plays easier shots, a cold one is tight
  const formBonus = form ? (form - 5) * 0.012 : 0;
  let base = q * 0.72 + 0.26 + fit + rand(-0.07, 0.07) + (batSkill - 60) / 380 + formBonus;
  if (del.loose) base += 0.18;

  if (q <= 0.02) {
    if (del.hitsStumps && Math.random() < 0.55) return { kind: 'wicket', runs: 0, text: 'Bowled him! A big loose swing and the stumps are everywhere.', symbol: 'W' };
    return { kind: 'dot', runs: 0, text: errMs != null ? 'Swung and missed! Beaten outside off.' : 'Beaten! The ball whizzed past the bat.', symbol: '•', beat: true };
  }
  const risk = shot === 'slog' ? 0.10 : shot === 'sweep' ? 0.06 : shot === 'uppercut' ? 0.08 : 0.02;
  if (q < 0.45 && Math.random() < (0.45 - q) * 1.5 + risk) {
    const how = del.lengthClass === 'short' || del.lengthClass === 'bouncer'
      ? pick(['Skied to midwicket!', 'Pop to deep square leg!', 'Straight to long-on!', 'Up in the air to point!'])
      : pick(['Edge and taken behind!', 'Caught to cover!', 'Dragged on to the bowler!', 'Little chance to mid-off!']);
    return { kind: 'wicket', runs: 0, text: pick(['Caught!', 'Gone!']) + ' ' + how, symbol: 'W', catchable: true };
  }
  const sixP = shot === 'slog' ? 0.55 : shot === 'uppercut' ? 0.48 : shot === 'pull' || shot === 'cut' ? 0.34 : 0.30;
  if (base >= 0.95 && Math.random() < sixP) {
    return { kind: 'six', runs: 6, text: pick(['MASSIVE! That is out of the ground!', 'Sixed! Into the stands!', 'Huge! That vanishes over long-on!']), symbol: '6' };
  }
  if (base >= 0.80) {
    return { kind: 'four', runs: 4, text: pick(['FOUR! Races to the rope!', 'Beautifully timed — four!', 'Pierces the field — four!']), symbol: '4' };
  }
  let runs = 0;
  if (base >= 0.66) runs = Math.random() < 0.4 ? 3 : 2;
  else if (base >= 0.52) runs = Math.random() < 0.6 ? 2 : 1;
  else if (base >= 0.40) runs = Math.random() < 0.55 ? 1 : 0;
  const txt = runs === 0
    ? pick(['Defended back to the bowler.', 'Blocked out. No run.', 'Pressed against — dot ball.'])
    : runs === 1 ? pick(['Pushed into the gap — they sneak a single.', 'Placed nicely, one run.'])
      : runs === 2 ? pick(['Into the gap, two runs!', 'Worked away for a couple.'])
        : pick(['Three! Great running!', 'Into the deep, they come back for three.']);
  return { kind: 'runs', runs, text: txt, symbol: String(runs) };
}

/* ---------------- ball / innings flow ---------------- */
function startBall(now) {
  const inn = G.innings;
  G.swung = false; G.swingErr = null; G.swingAt = 0; G.leaveIntent = false;
  G.aiSwingAt = null; G.aiTempo = null; G.ballAnim = null; G.stumpsBroken = false;
  // the AI captain re-sets the field at the start of each over
  if (inn.humanBats && inn.legal % 6 === 0) {
    const want = chooseFieldSet();
    if (G.fieldSet !== want) {
      applyFieldSet(want);
      pushComm(`Field changes — ${want} field set.`);
    }
  }
  G.fielders.forEach(f => { f.x = f.hx; f.y = f.hy; f.tx = f.hx; f.ty = f.hy; });
  if (inn.humanBats) {
    // human batting: AI bowls
    G.del = buildAIDelivery(inn);
  } else {
    G.del = null; // built after meters
  }
  G.phase = 'runup';
  G.deadline = now + rand(520, 760);
  G.bowlerY = 40;
}
function launchBall(now) {
  const inn = G.innings;
  if (!G.del) {
    // human bowling: meters already done, build from stored meter results
    G.del = makeDelivery(G.plan, G.lenT, G.lineOff, G.loose);
  }
  G.releaseTime = now;
  G.hitTime = now + G.del.tFlight + rand(-25, 25);
  // track the human's bowling patterns for AI adaptation
  if (!inn.humanBats && G.del) {
    G.planHistory.push(G.del.type);
    if (G.planHistory.length > 8) G.planHistory.shift();
    const counts = {};
    G.planHistory.forEach(p => counts[p] = (counts[p] || 0) + 1);
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    G.aiKnowsPlan = top && top[1] >= 4;
    G.lastPlan = G.del.type;
  }
  if (!inn.humanBats) {
    // AI batting: schedule its swing. Sigma is tuned so even casual players see
    // real misses, dots and wickets against the AI.
    const T = TIMING[S.difficulty];
    let sigma = T.aiSigma;
    if (G.del.loose) sigma *= 0.8;
    if (G.del.lengthClass === 'yorker') sigma *= 1.15;
    G.aiSwingAt = G.hitTime + clamp(gauss() * sigma, -180, 180);
    // AI chase tempo: attack when the required rate is high, rotate when low
    if (inn.target) {
      const need = inn.target - inn.runs;
      const ballsLeft = S.overs * 6 - inn.legal;
      const rrr = ballsLeft > 0 ? need / ballsLeft * 6 : 99;
      G.aiTempo = rrr > 9 ? 'attack' : rrr > 7 ? 'normal' : 'rotate';
    }
    G.aiShot = aiShot(G.del);
  }
  G.phase = 'flight';
  sfx.swing();
}
function aiShot(del) {
  const r = Math.random();
  if (Math.abs(del.lineOff) > 62 && r < 0.4) return 'leave';
  // AI has learned your patterns: if you overuse one plan, it preps for it
  const learned = G.aiKnowsPlan && G.lastPlan === del.type;
  if (G.aiTempo === 'attack') {
    // hunt boundaries regardless of risk
    if (r < 0.45) return 'slog';
    if (r < 0.7) return del.lengthClass === 'bouncer' ? 'uppercut' : 'pull';
    return 'drive';
  }
  if (G.aiTempo === 'rotate') {
    // singles and twos: safe shots
    if (r < 0.45) return 'drive';
    if (r < 0.75) return 'flick';
    return 'sweep';
  }
  if (del.lengthClass === 'bouncer') {
    if (learned) return r < 0.6 ? 'uppercut' : r < 0.85 ? 'pull' : 'leave';
    return r < 0.35 ? 'uppercut' : r < 0.6 ? 'pull' : r < 0.8 ? 'cut' : 'leave';
  }
  if (del.type === 'slower' && r < 0.3) return 'slog'; // baited by the wrong length
  if (del.lengthClass === 'short') return r < 0.5 ? 'pull' : r < 0.75 ? 'cut' : r < 0.9 ? 'slog' : 'drive';
  if (del.lengthClass === 'yorker' || del.lengthClass === 'fulltoss') return r < 0.4 ? 'drive' : r < 0.7 ? 'slog' : 'flick';
  return r < 0.35 ? 'drive' : r < 0.6 ? 'flick' : r < 0.8 ? 'slog' : r < 0.9 ? 'sweep' : 'cut';
}
function humanSwing(now) {
  if (!G || G.phase !== 'flight' || G.swung) return;
  ensureAudio();
  G.swung = true;
  G.swingAt = now;
  G.swingErr = now - G.hitTime; // negative = early
  sfx.swing();
}
function humanLeave(now) {
  if (!G || G.phase !== 'flight' || G.swung) return;
  G.swung = true;
  G.leaveIntent = true;
}
function resolveAtPlane(now) {
  const inn = G.innings;
  let out;
  if (inn.humanBats) {
    const shot = (G.leaveIntent || !G.swung) ? 'leave' : G.shot;
    G.lastShot = shot;
    out = resolveBall(shot, G.swung ? G.swingErr : null, G.del, 62, true, inn.striker.form);
  } else {
    G.lastShot = G.aiShot;
    out = resolveBall(G.aiShot, G.aiSwingAt ? (G.aiSwingAt - G.hitTime) : null, G.del, inn.bat.roster[0].skill, false, inn.striker.form);
    // fielding drops when human bowls
    if (out.kind === 'wicket' && /Caught|Skied|Pop|Edge|Dragged|little|Little|Straight to/.test(out.text)) {
      const dropP = clamp(0.22 - inn.bowl.strength * 0.015 + (S.difficulty === 'casual' ? 0.06 : S.difficulty === 'legend' ? -0.06 : 0), 0.06, 0.3);
      if (Math.random() < dropP) {
        out = { kind: 'drop', runs: 0, text: 'DROPPED! ' + out.text.replace('Caught!', 'A chance!').replace('Gone! ', ''), symbol: 'D' };
      }
    }
  }
  applyOutcome(out, now);
}
function applyOutcome(out, now) {
  const inn = G.innings;
  // WIDE: ball sprayed wide, batter didn't hit it — 1 run, ball not counted
  if (G.del && G.del.wide && out.kind === 'dot') {
    inn.runs += 1;
    const wb = inn.bowlerStats[inn.bowler.name];
    wb.runs += 1;
    inn.recent.push('wd');
    if (inn.recent.length > 6) inn.recent.shift();
    pushComm('WIDE! Way outside the reach — one run to the total.');
    showBanner('WIDE +1', '');
    sfx.dot();
    G.ballAnim = {
      kind: 'wide', x0: PITCH_X, y0: BAT_Y - 8,
      x1: PITCH_X + (G.del.lineOff > 0 ? 90 : -90), y1: KEEPER_POS.y + 34,
      fly: false, t0: now, dur: 650, spin: 0,
    };
    updateHUD();
    if (inn.target && inn.runs >= inn.target) { G.inningsOver = true; G.endKind = 'chased'; }
    G.phase = 'result';
    G.deadline = now + 1250;
    return;
  }
  inn.legal++;
  const bs = inn.bowlerStats[inn.bowler.name];
  bs.balls++;
  const striker = inn.striker;
  striker.balls++;
  // form: reward good shots, punish poor ones and dismissals
  if (out.kind === 'six') striker.form = clamp(striker.form + 3, 0, 10);
  else if (out.kind === 'four') striker.form = clamp(striker.form + 2, 0, 10);
  else if (out.kind === 'runs') striker.form = clamp(striker.form + (out.runs >= 2 ? 1 : 0), 0, 10);
  else if (out.kind === 'wicket') { striker.form = 0; }
  else if (out.kind === 'dot' && out.beat) striker.form = clamp(striker.form - 1, 0, 10);
  // recent-balls tracking for hat-trick
  inn.lastBalls.push(out.kind === 'wicket' ? 'W' : 'x');
  if (inn.lastBalls.length > 3) inn.lastBalls.shift();
  // per-over wicket tracking
  const overIdx = Math.floor((inn.legal - 1) / 6);
  inn.overWkts[overIdx] = (inn.overWkts[overIdx] || 0) + (out.kind === 'wicket' ? 1 : 0);
  const runsBefore = striker.runs;
  if (out.kind === 'wicket') {
    inn.wkts++;
    striker.out = out.text;
    bs.wkt++;
    sfx.wicket();
    if (/Bowled/.test(out.text)) { G.stumpsBroken = true; }
    showBanner('WICKET!', 'out');
    // DRS hook: human out and has a review left
    if (inn.humanBats && inn.drsLeft > 0) {
      G.pendingDRS = { out, runsBefore };
      offerDRS(out, now);
      return; // pause resolution until the decision
    }
    // AI may also review (only when it makes sense and it has one left)
    if (!inn.humanBats && inn.drsLeft > 0 && out.catchable && Math.random() < 0.5) {
      const upheld = Math.random() < 0.55;
      inn.drsLeft = 0;
      if (upheld) {
        pushComm('The AI reviews... and the on-field decision stands. It stays out.');
        showBanner('DRS: OUT CONFIRMED', 'out');
      } else {
        pushComm('The AI reviews... and it is NOT OUT! Huge escape!');
        showBanner('DRS: NOT OUT!', '');
        sfx.four();
        inn.wkts--; striker.out = null; bs.wkt--;
        if (inn.overWkts[overIdx]) inn.overWkts[overIdx]--;
        if (inn.lastBalls.length) inn.lastBalls[inn.lastBalls.length - 1] = 'x';
        out = { kind: 'survived', runs: 0, text: 'Reviewed and kept his name. Lucky escape for the AI.', symbol: '•' };
      }
    }
  } else if (out.kind === 'six') {
    inn.runs += 6; striker.runs += 6; striker.sixes++; bs.runs += 6;
    sfx.six(); showBanner('SIX!', 'six'); sfx.crowd();
  } else if (out.kind === 'four') {
    inn.runs += 4; striker.runs += 4; striker.fours++; bs.runs += 4;
    sfx.four(); showBanner('FOUR!', 'four');
  } else if (out.kind === 'runs') {
    inn.runs += out.runs; striker.runs += out.runs; bs.runs += out.runs;
    sfx.crack();
  } else if (out.kind === 'drop') {
    sfx.dot(); showBanner('DROPPED!', '');
  } else if (out.kind === 'survived') {
    sfx.dot();
  } else {
    sfx.dot();
  }
  completeBall(out, now, runsBefore);
}
function completeBall(out, now, runsBefore) {
  const inn = G.innings;
  const striker = inn.striker;
  const bs = inn.bowlerStats[inn.bowler.name];
  const overIdx = Math.floor((inn.legal - 1) / 6);
  // milestones are checked after the runs and the wicket are on the score
  if (inn.humanBats) {
    if (out.kind === 'six') {
      inn.sixesThisMatch++;
      if (inn.sixesThisMatch >= 4) unlockAchievement('sixhammer');
    }
    if (striker.runs >= 50 && runsBefore < 50) unlockAchievement('fifty');
    if (striker.runs >= 100 && runsBefore < 100) unlockAchievement('century');
    if (out.kind === 'wicket' && striker.runs === 0) unlockAchievement('duck');
  }
  if (!inn.humanBats && inn.bowler.you && out.kind === 'wicket') {
    if (bs.wkt === 5) unlockAchievement('fivefer');
    if (inn.lastBalls.length === 3 && inn.lastBalls.every(b => b === 'W')) unlockAchievement('hatrick');
  }
  inn.recent.push(out.symbol);
  if (inn.recent.length > 6) inn.recent.shift();
  pushComm(out.text);

  // ball animation: end the ball at the fielder nearest to the shot direction (or rope/stands)
  const ang = (shotAngle(G.lastShot || (inn.humanBats ? G.shot : G.aiShot)) ) * Math.PI / 180;
  let dist = 60, fly = false, endPt = null;
  const dirX = Math.sin(ang), dirY = -Math.cos(ang);
  if (out.kind === 'four') {
    dist = 500;
    // stop at the rope along this direction
    dist = boundaryAlong(dirX, dirY);
  } else if (out.kind === 'six') {
    dist = boundaryAlong(dirX, dirY) + 140; fly = true;
  } else if (out.kind === 'runs') {
    dist = 90 + out.runs * 95;
    // find the fielder closest to the line of the shot and finish the ball at him
    let best = null, bd = 1e9;
    G.fielders.forEach(f => {
      const fx = f.x - PITCH_X, fy = f.y - 8;
      const along = fx * dirX + fy * dirY;
      const perp = Math.abs(fx * -dirY + fy * dirX);
      const score = perp + Math.abs(along - dist) * 0.35;
      if (score < bd) { bd = score; best = f; }
    });
    if (best) {
      dist = Math.max(60, (best.x - PITCH_X) * dirX + (best.y - 8) * dirY);
      endPt = { x: best.x - PITCH_X, y: best.y };
      best.tx = best.x; best.ty = best.y;
    }
  } else if (out.kind === 'wicket' || out.kind === 'drop' || out.kind === 'survived') {
    dist = 0;
  }
  if (out.kind === 'wicket') {
    // caught behind / in the field: fly the ball to the fielder for that dismissal
    if (out.catchable) {
      let best = null, bd = 1e9;
      const wantFar = !/behind|keeper|slip/i.test(out.text);
      G.fielders.forEach(f => { const d = (f.x - PITCH_X) ** 2 + (f.y - 200) ** 2; if (d < bd) { bd = d; best = f; } });
      if (best && !/behind|keeper|slip/i.test(out.text)) endPt = { x: best.x - PITCH_X, y: best.y };
      else endPt = { x: KEEPER_POS.x, y: KEEPER_POS.y + 8 }; // behind the stumps
    } else {
      endPt = { x: 0, y: STUMP_BAT_Y + 4 }; // bowled — the ball hits the stumps
    }
  }
  const rawX = PITCH_X + dirX * dist, rawY = (BAT_Y - 8) + dirY * dist;
  // clamp to the oval so the ball doesn't sail off the field on fours
  let ex = endPt ? PITCH_X + endPt.x : rawX, ey = endPt ? endPt.y : rawY;
  if (!endPt) {
    const ox = (ex - 480) / 452, oy = (ey - 300) / 278;
    const r2 = ox * ox + oy * oy;
    if (r2 > 1 && !fly) { const k = 1 / Math.sqrt(r2); ex = 480 + (ex - 480) * k; ey = 300 + (ey - 300) * k; }
  }
  G.ballAnim = {
    kind: out.kind,
    x0: PITCH_X, y0: BAT_Y - 8,
    x1: ex, y1: ey,
    fly, t0: now, dur: out.kind === 'six' ? 1000 : out.kind === 'four' ? 900 : out.kind === 'wicket' ? 620 : 800,
    spin: rand(-6, 6),
  };
  // fielder chases for 1-3
  if (out.kind === 'runs' && out.runs > 0) {
    let best = null, bd = 1e9;
    G.fielders.forEach(f => { const d = (f.x - ex) ** 2 + (f.y - ey) ** 2; if (d < bd) { bd = d; best = f; } });
    if (best) { best.tx = ex; best.ty = ey; }
  }

  // save a slow-motion replay for the big moments
  if (out.kind === 'four' || out.kind === 'six' || out.kind === 'wicket') {
    G.replay = {
      kind: out.kind, x0: PITCH_X, y0: BAT_Y - 8, x1: ex, y1: ey,
      fly, shot: G.lastShot || (inn.humanBats ? G.shot : G.aiShot),
    };
  } else {
    G.replay = null;
  }
  G.replayDone = false;

  // the incoming batter takes the striker's end before any change of ends
  if (out.kind === 'wicket') {
    if (inn.nextBat < inn.roster.length) {
      inn.striker = inn.roster[inn.nextBat++];
      const incoming = inn.striker.name;
      setTimeout(() => { if (G) showBanner('NEW BATTER: ' + incoming.toUpperCase(), ''); }, 900);
    }
  }

  // strike rotation
  let swapped = false;
  if (out.kind === 'runs' && out.runs % 2 === 1) { swapStrike(); swapped = true; }
  if (inn.legal % 6 === 0 && inn.legal > 0) {
    if (!swapped) swapStrike();
    // the human keeps the ball; only the AI changes its bowler between overs
    const bowledByYou = inn.bowler.you;
    if (inn.humanBats) {
      const pool = inn.bowl.roster.filter(p => p.name !== inn.bowler.name);
      inn.bowler = { name: pick(pool).name, you: false };
      inn.bowlerStats[inn.bowler.name] = inn.bowlerStats[inn.bowler.name] || { balls: 0, runs: 0, wkt: 0 };
    }
    showBanner(`END OF OVER ${Math.floor(inn.legal / 6)} — ${inn.runs}/${inn.wkts}`, '');
    // "Over and Out" achievement: every wicket of a completed over fell to the bowler
    if (!inn.humanBats && bowledByYou && inn.overWkts[overIdx] >= 1) {
      const ballsThisOver = inn.legal % 6 === 0 ? 6 : inn.legal % 6;
      if (ballsThisOver === 6 && inn.overWkts[overIdx] === ballsThisOver && ballsThisOver >= 6) {
        unlockAchievement('superover');
      }
    }
  }

  updateHUD();

  // end checks
  const allOut = inn.wkts >= inn.roster.length - 1;
  const oversDone = inn.legal >= S.overs * 6;
  const chased = inn.target && inn.runs >= inn.target;
  if (allOut || oversDone || chased) {
    G.inningsOver = true;
    G.endKind = allOut ? 'allout' : chased ? 'chased' : 'overs';
  } else if (inn.legal % 6 === 0 && inn.legal > 0) {
    // brief over break handled by banner
  }

  G.phase = 'result';
  G.deadline = now + 1500;
}
function offerDRS(out, now) {
  const inn = G.innings;
  G.paused = true;
  const marginal = out.catchable || /Bowled/.test(out.text);
  const g = G; // capture: match may be torn down while the overlay is open
  overlay('DRS — Review available',
    `You are given out. You have <b>1 review</b> left this innings.${marginal ? ' This one looked <b>marginal</b>.' : ' This one looked <b>clear</b>.'}`,
    [
      {
        label: '📺 Take review', cls: 'btn-primary', fn: () => {
          if (G !== g) return; // match abandoned
          hideOverlay();
          g.paused = false;
          inn.drsLeft = 0;
          const p = marginal ? 0.62 : 0.3;
          const overturned = Math.random() < p;
          if (overturned) {
            unlockAchievement('drswin');
            inn.wkts--; inn.striker.out = null;
            inn.bowlerStats[inn.bowler.name].wkt--;
            pushComm('DRS: NOT OUT! Huge reprieve — the batting side is rock solid.');
            showBanner('DRS: NOT OUT!', '');
            sfx.four();
            finishAfterDRS(now, false);
          } else {
            unlockAchievement('drslose');
            pushComm('DRS: OUT confirmed. The decision stands and you walk back.');
            showBanner('DRS: OUT CONFIRMED', 'out');
            finishAfterDRS(now, true);
          }
        }
      },
      {
        label: 'Accept it', fn: () => { if (G !== g) return; hideOverlay(); g.paused = false; finishAfterDRS(now, true); }
      },
    ]);
}
function finishAfterDRS(now, outStands) {
  const inn = G && G.innings;
  if (!inn) return;
  const pending = G.pendingDRS || {};
  G.pendingDRS = null;
  const runsBefore = pending.runsBefore != null ? pending.runsBefore : inn.striker.runs;
  let out = pending.out || { kind: 'wicket', runs: 0, text: 'Wicket.', symbol: 'W' };
  if (!outStands) {
    const overIdx = Math.floor((inn.legal - 1) / 6);
    if (inn.overWkts[overIdx]) inn.overWkts[overIdx]--;
    if (inn.lastBalls.length) inn.lastBalls[inn.lastBalls.length - 1] = 'x';
    out = { kind: 'survived', runs: 0, text: 'DRS: NOT OUT. The batter survives.', symbol: '•' };
  }
  completeBall(out, now, runsBefore);
}
function swapStrike() {
  const inn = G.innings;
  const t = inn.striker; inn.striker = inn.nonstriker; inn.nonstriker = t;
}
function afterOutcome(now) {
  const inn = G.innings;
  if (G.inningsOver) {
    if (G.inningsNo === 1) {
      inningsBreak();
    } else {
      G.ended = true;
      showResult();
    }
    return;
  }
  // TV-style slow-motion replay after boundaries and wickets (skippable with a tap)
  if (G.replay && !G.replayDone) {
    G.replayDone = true;
    G.replayStart = now;
    G.phase = 'replay';
    G.deadline = now + 1700;
    return;
  }
  // chase pressure commentary
  if (inn.target) {
    const need = inn.target - inn.runs;
    const ballsLeft = S.overs * 6 - inn.legal;
    if (ballsLeft > 0 && need <= ballsLeft * 18 && Math.random() < 0.5) {
      pushComm(`Required ${need} off ${ballsLeft}.`);
    }
  }
  G.swung = false; G.swingAt = 0;
  G.phase = 'idle';
  G.deadline = now + 650;
}
function finishReplay(now) {
  G.replayDone = true;
  const inn = G.innings;
  if (inn && inn.target) {
    const need = inn.target - inn.runs;
    const ballsLeft = S.overs * 6 - inn.legal;
    if (ballsLeft > 0 && need <= ballsLeft * 18 && Math.random() < 0.5) pushComm(`Required ${need} off ${ballsLeft}.`);
  }
  G.swung = false; G.swingAt = 0;
  G.phase = 'idle';
  G.deadline = now + 400;
}
function inningsBreak() {
  const inn = G.innings;
  const firstTotal = inn.runs, firstWkts = inn.wkts;
  G.paused = true;
  const html = `<b>${inn.bat.name}</b> made <b>${firstTotal}/${firstWkts}</b>.<br>` +
    (inn.humanBats ? 'You now bowl to defend the total.' : 'You now bat — chase <b>' + (firstTotal + 1) + '</b> to win!');
  overlay('Innings break', html, [
    {
      label: 'Start second innings', cls: 'btn-primary', fn: () => {
        hideOverlay();
        G.paused = false;
        const inn2 = newInnings(inn.bowl, inn.bat, firstTotal + 1);
        G.innings = inn2;
        G.inningsNo = 2;
        if (inn2.humanBats) {
          inn2.bowler = { name: pick(inn2.bowl.roster).name, you: false };
        } else {
          inn2.bowler = { name: 'You', you: true, skill: 62 };
        }
        inn2.bowlerStats[inn2.bowler.name] = { balls: 0, runs: 0, wkt: 0 };
        G.inningsOver = false; G.endKind = null;
        pushComm(inn2.humanBats ? `Chase on! ${inn2.target} to win from ${S.overs} overs.` : `Defend ${inn2.target - 1}. You have the ball.`);
        G.swung = false; G.swingAt = 0;
        G.phase = 'idle';
        G.deadline = performance.now() + 900;
        updateHUD(); buildChips();
      }
    }
  ]);
}

/* ---------------- HUD / commentary / overlays ---------------- */
function updateHUD() {
  const inn = G.innings;
  $('#hud-team').textContent = (inn.humanBats ? 'YOU ' : '') + inn.bat.short;
  $('#hud-score').textContent = `${inn.runs}/${inn.wkts}`;
  $('#hud-overs').textContent = `${(Math.floor(inn.legal / 6))}.${inn.legal % 6} / ${S.overs}`;
  const rr = $('#hud-rr');
  if (rr) {
    const bowled = inn.legal / 6;
    rr.textContent = 'RR ' + (bowled > 0 ? (inn.runs / bowled).toFixed(2) : '0.00');
  }
  if (inn.target) {
    const need = inn.target - inn.runs;
    const ballsLeft = S.overs * 6 - inn.legal;
    $('#hud-need').textContent = ballsLeft > 0 ? `Need ${need} off ${ballsLeft}` : '';
  } else $('#hud-need').textContent = '';
  const st = inn.striker, ns = inn.nonstriker;
  $('#hud-batters').innerHTML = `<b>${st.name}</b> ${st.runs}(${st.balls}) · <b>${ns ? ns.name : '—'}</b> ${ns ? ns.runs + '(' + ns.balls + ')' : ''}`;
  const bs = inn.bowlerStats[inn.bowler.name];
  $('#hud-bowler').innerHTML = `<b>${inn.bowler.name}</b> ${bs.wkt}-${bs.runs} (${(Math.floor(bs.balls / 6))}.${bs.balls % 6})`;
  $('#hud-chips').innerHTML = inn.recent.map(s => `<span class="chip ${s === 'W' ? 'hot' : ''}">${s}</span>`).join('');
  // form meter
  const fill = $('#hud-form-fill');
  if (fill) {
    const f = st.form || 0;
    fill.style.width = (10 + f * 9) + '%';
    fill.className = 'form-fill' + (f >= 7 ? ' fire' : f >= 4 ? ' hot' : '');
  }
  // DRS button state
  const drs = $('#btn-drs');
  if (drs) {
    const canReview = inn.humanBats && inn.drsLeft > 0 && !G.inningsOver;
    drs.disabled = !canReview;
    drs.classList.toggle('available', canReview && inn.drsPending === false);
  }
}
function pushComm(text) {
  // don't repeat the same line twice in a row
  if (G.recentComm.length && G.recentComm[G.recentComm.length - 1] === text) return;
  G.recentComm.push(text);
  if (G.recentComm.length > 3) G.recentComm.shift();
  $('#commentary').textContent = G.recentComm.join('  •  ');
}
function showBanner(text, cls) {
  const b = $('#banner');
  b.textContent = text;
  b.className = cls || '';
  b.classList.remove('hidden');
  G.bannerUntil = performance.now() + 1300;
}
function overlay(title, body, actions) {
  $('#overlay-title').textContent = title;
  $('#overlay-body').innerHTML = body;
  const box = $('#overlay-actions');
  box.innerHTML = '';
  actions.forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || '');
    b.textContent = a.label;
    b.onclick = () => { ensureAudio(); sfx.tap(); a.fn(); };
    box.appendChild(b);
  });
  $('#overlay').classList.remove('hidden');
}
function hideOverlay() { $('#overlay').classList.add('hidden'); }

/* ---------------- chips (shots / plans) ---------------- */
function buildChips() {
  const inn = G.innings;
  const shotBox = $('#shot-chips');
  shotBox.innerHTML = '';
  SHOTS.forEach(s => {
    const c = document.createElement('button');
    c.className = 'chip' + (G.shot === s.id ? ' sel' : '');
    c.textContent = `${s.key} ${s.label}`;
    c.onclick = () => { G.shot = s.id; sfx.tap(); buildChips(); };
    shotBox.appendChild(c);
  });
  const delBox = $('#del-chips');
  delBox.innerHTML = '';
  DELIVERY_PLANS.forEach(d => {
    const c = document.createElement('button');
    c.className = 'chip' + (G.plan === d.id ? ' sel' : '');
    c.textContent = d.label;
    c.onclick = () => { if (G.phase === 'meter_line' || G.phase === 'meter_length') return; G.plan = d.id; sfx.tap(); buildChips(); };
    delBox.appendChild(c);
  });
  $('#ctl-bat').classList.toggle('hidden', !inn || !inn.humanBats);
  $('#ctl-bowl').classList.toggle('hidden', !inn || inn.humanBats);
}

/* ---------------- bowling meters ---------------- */
function startMeters(now) {
  // called before runup when human is bowling
  G.phase = 'meter_line';
  G.meterStart = now;
  G.meterZone = rand(0.2, 0.8);
  G.meterHalf = TIMING[S.difficulty].meterHalf;
  G.sweepMs = S.difficulty === 'casual' ? 950 : S.difficulty === 'pro' ? 780 : 640;
}
function meterPos(now) {
  const u = ((now - G.meterStart) / G.sweepMs) % 2;
  return u < 1 ? u : 2 - u;
}
function lockMeter(now) {
  const pos = meterPos(now);
  const acc = clamp(1 - Math.abs(pos - G.meterZone) / G.meterHalf, 0, 1);
  if (G.phase === 'meter_line') {
    G.lineAcc = acc;
    G.lineOff = (G.meterZone - 0.5) * 140 + (1 - acc) * 55 * (gauss() < 0 ? -1 : 1);
    G.phase = 'meter_length';
    G.meterStart = now;
    G.meterZone = rand(0.25, 0.9); // maps to length
    sfx.lock();
    return;
  }
  if (G.phase === 'meter_length') {
    G.lenAcc = acc;
    const t = lengthFromMeter(G.meterZone);
    const dev = (1 - acc) * (G.plan === 'bouncer' ? 0.04 : 0.17) * (gauss() < 0 ? -1 : 1);
    G.lenT = G.plan === 'bouncer' ? clamp(t + dev, 0.32, 0.41) : t + dev;
    G.loose = G.lenT > 1.02;
    sfx.lock();
    G.phase = 'runup';
    G.deadline = now + rand(520, 760);
    G.bowlerY = 40;
  }
}
function humanBowlingTap(now) {
  if (!G) return;
  ensureAudio();
  if (G.phase === 'meter_line' || G.phase === 'meter_length') lockMeter(now);
}

/* ---------------- tick ---------------- */
function tick(now) {
  if (!G || G.paused) return;
  // banner timeout
  if (G.bannerUntil && now > G.bannerUntil) { $('#banner').classList.add('hidden'); G.bannerUntil = 0; }
  // fielders drift home / chase the ball
  G.fielders.forEach(f => {
    const dx = f.tx - f.x, dy = f.ty - f.y;
    const d = Math.hypot(dx, dy);
    const speed = G.phase === 'result' || G.phase === 'flight' ? 0.16 : 0.07;
    if (d > 0.5) { f.x += dx * speed; f.y += dy * speed; }
    // ease back to fielding position once the ball is dead
    if (G.phase === 'idle' || G.phase === 'runup') {
      const hx = f.hx - f.x, hy = f.hy - f.y;
      const hd = Math.hypot(hx, hy);
      if (hd > 1) { f.x += hx * 0.045; f.y += hy * 0.045; }
    }
  });
  switch (G.phase) {
    case 'idle':
      if (now >= G.deadline) {
        if (G.innings && !G.innings.humanBats) startMeters(now);
        else startBall(now);
      }
      break;
    case 'runup':
      G.bowlerY = 40 + (110 - 40) * clamp(1 - (G.deadline - now) / 640, 0, 1);
      if (now >= G.deadline) launchBall(now);
      break;
    case 'flight': {
      if (!G.innings.humanBats && G.aiSwingAt && !G.swung && now >= G.aiSwingAt) {
        G.swung = true; // AI swings (err implied by aiSwingAt - hitTime)
        G.swingAt = now;
      }
      if (G.swung && now >= G.hitTime + 30) {
        G.lastShot = G.innings.humanBats ? (G.leaveIntent ? 'leave' : G.shot) : G.aiShot;
        resolveAtPlane(now);
      } else if (!G.swung && now >= G.hitTime + 120) {
        // no swing: leave or beaten
        G.lastShot = G.leaveIntent ? 'leave' : null;
        if (G.innings.humanBats && !G.leaveIntent && G.shot === 'leave') G.lastShot = 'leave';
        resolveAtPlane(now);
      }
      break;
    }
    case 'result':
      if (now >= G.deadline) {
        // showResult / inningsBreak switch screens and may leave phase as 'result';
        // guard against re-entering after the match has ended
        if (G.ended) break;
        afterOutcome(now);
      }
      break;
    case 'replay':
      if (now >= G.deadline) finishReplay(now);
      break;
  }
  // particles
  G.particles = G.particles.filter(p => (p.life -= 0.02) > 0);
  G.particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; });
}

/* ---------------- drawing ---------------- */
const canvas = $('#cv'), ctx = canvas.getContext('2d');
let renderScale = 1;
function fitCanvas() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(320, Math.round(r.width * dpr));
  canvas.height = Math.max(200, Math.round(r.height * dpr));
  renderScale = canvas.width / W;
}
window.addEventListener('resize', fitCanvas);

/* ---------------- 3D broadcast camera ----------------
   World: x = across the pitch (px units, 0 = centre line), y = along the pitch
   (116 bowler end → 486 striker end), z = height above ground. The camera hovers
   behind the bowler's end and slowly swings out to the sideline, TV-style.        */
function camPos() {
  const t = (performance.now() / 1000);
  // the camera sits behind the side the human controls:
  // batting -> behind the striker's end (you see your batter up close, bowler far away)
  // bowling -> behind the bowler's end (your bowler runs in toward you, batter far away)
  const humanBat = G && G.innings && G.innings.humanBats;
  const base = humanBat ? Math.PI / 2 : -Math.PI / 2;
  // gentle TV drift, a few degrees, slow — steady like a broadcast camera
  const az = base + Math.sin(t * 0.25) * 0.09;
  const R = 500;
  const cx = Math.cos(az) * R;
  const cy = 300 + Math.sin(az) * R;
  const lx = 0 - cx, ly = (humanBat ? 360 : 300) - cy;
  const len = Math.hypot(lx, ly) || 1;
  return {
    x: cx, y: cy, z: 200,
    yaw: Math.atan2(ly / len, lx / len),
    pitch: 0.42,
    f: 640,
  };
}
function worldToCam(wx, wy, wz, cam) {
  // vector from camera to the point
  const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
  // yaw: cam.yaw is the direction the camera looks, in the x-y plane
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const fwd = dx * cy + dy * sy;             // horizontal distance along look direction
  const right = -dx * sy + dy * cy;          // horizontal distance to the right
  // camera pitches down by cam.pitch. h = height above the camera (positive = lower than camera? no):
  // world z is up, so a point below the camera has dz negative; use height = -dz for "below".
  // forward axis = (cos p, -sin p) in (fwd, up); up axis = (sin p, cos p).
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const below = -dz;                          // positive when the point is below the camera
  const depth = fwd * cp + below * sp;
  const up = fwd * sp - below * cp;
  return { x: right, y: up, z: depth };
}
function project(wx, wy, wz, cam) {
  const c = worldToCam(wx, wy, wz, cam);
  if (c.z <= 8) return null;
  const f = cam.f;
  return { x: W / 2 + (c.x / c.z) * f, y: H / 2 - (c.y / c.z) * f, s: f / c.z, depth: c.z };
}
/* ---------------- 3D stadium dressing ---------------- */
let STADIUM = null;
function buildStadium() {
  if (STADIUM) return STADIUM;
  const crowd = [], boards = [];
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // stands: two arcs of crowd behind each straight boundary, plus a ring around the outfield
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2;
    const tier = rnd() < 0.5 ? 0 : 1;
    const rx = 520 + tier * 26 + rnd() * 14;
    const ry = 330 + tier * 20 + rnd() * 12;
    crowd.push({
      x: Math.cos(a) * rx, y: 300 + Math.sin(a) * ry,
      z: 6 + tier * 14 + rnd() * 6,
      c: ['#e0533d', '#2f9ddb', '#e8a33d', '#c9c2b4', '#7b5cff', '#2fbf71', '#f3f6f8'][Math.floor(rnd() * 7)],
    });
  }
  // advertising boards flanking the boundary (sight-screen ends kept clear)
  const boardCols = ['#0e1c2c', '#7b5cff', '#2f9ddb', '#e0533d', '#2fbf71'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.15;
    if (Math.abs(Math.sin(a)) > 0.82) continue; // keep behind-the-stumps sight screens clear
    const bx = Math.cos(a) * 490, by = 300 + Math.sin(a) * 315;
    boards.push({ x: bx, y: by, col: boardCols[i % boardCols.length], a });
  }
  STADIUM = { crowd, boards };
  return STADIUM;
}
function drawGround3D(now, P) {
  // mowing stripes: 8 bands across the outfield, clipped to the field ellipse
  const ring = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const p = P(Math.cos(a) * 470, 300 + Math.sin(a) * 295, 0);
    if (p) ring.push(p);
  }
  if (ring.length < 3) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ring[0].x, ring[0].y);
  ring.slice(1).forEach(c => ctx.lineTo(c.x, c.y));
  ctx.closePath();
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, 700);
  g.addColorStop(0, '#156338'); g.addColorStop(1, '#0a2c1a');
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // stripes along the pitch direction (world x bands)
  for (let s = -4; s < 4; s++) {
    if (s % 2 === 0) continue;
    const x0 = s * 118, x1 = (s + 1) * 118;
    const q = [P(x0, -120, 0), P(x1, -120, 0), P(x1, 720, 0), P(x0, 720, 0)];
    if (!q.every(Boolean)) continue;
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); q.slice(1).forEach(c => ctx.lineTo(c.x, c.y)); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawCrowd3D(now, P) {
  const st = buildStadium();
  // a dark stand backdrop band (annulus behind the rope)
  ctx.strokeStyle = 'rgba(10,18,28,.85)'; ctx.lineWidth = 26;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const p = P(Math.cos(a) * 540, 300 + Math.sin(a) * 345, 0);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // crowd dots with tiny bobbing motion; the stand erupts on boundaries
  const t = now * 0.004;
  const excite = (G && G.ballAnim && G.phase === 'result' && (G.ballAnim.kind === 'six' || G.ballAnim.kind === 'four'))
    ? clamp(1 - (now - G.ballAnim.t0) / 1800, 0, 1) : 0;
  st.crowd.forEach((c, i) => {
    const bob = Math.sin(t * (1 + excite * 2.2) + i) * (1.5 + excite * 4);
    const p = P(c.x, c.y, c.z + bob + excite * Math.abs(Math.sin(i * 1.7 + t * 3)) * 6);
    if (!p) return;
    const r = Math.max(1.1, 3.2 * p.s);
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // advertising boards with tiny text blocks
  st.boards.forEach((b, i) => {
    const p0 = P(b.x, b.y, 0), p1 = P(b.x, b.y, 14);
    if (!p0 || !p1) return;
    const w = Math.max(14, 34 * p0.s);
    const h = Math.max(3, p0.y - p1.y);
    ctx.fillStyle = b.col;
    ctx.fillRect(p0.x - w / 2, p1.y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(p0.x - w * 0.34, p1.y + h * 0.3, w * 0.68, Math.max(1, h * 0.22));
  });
}
function drawScene3D(now) {
  const cam = camPos();
  const P = (x, y, z) => project(x, y, z, cam);
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1626'); sky.addColorStop(0.5, '#14344e'); sky.addColorStop(1, '#0d3a24');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // horizon glow
  const hg = ctx.createRadialGradient(W / 2, H * 0.30, 30, W / 2, H * 0.30, 560);
  hg.addColorStop(0, 'rgba(120,200,255,.14)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
  // crowd + boards sit outside the rope, behind the ground
  drawCrowd3D(now, P);
  // striped ground
  drawGround3D(now, P);
  // boundary rope
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const p = P(Math.cos(a) * 452, 300 + Math.sin(a) * 278, 0);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // 30-yard circle
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
  ctx.beginPath(); started = false;
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const p = P(Math.cos(a) * 300, 300 + Math.sin(a) * 190, 0);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  // pitch strip with worn patch near the crease
  const pc = [P(-40, 100, 0), P(40, 100, 0), P(40, 504, 0), P(-40, 504, 0)];
  if (pc.every(Boolean)) {
    const pg = ctx.createLinearGradient(pc[0].x, pc[0].y, pc[3].x, pc[3].y);
    pg.addColorStop(0, '#d4b478'); pg.addColorStop(1, '#b8955a');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(pc[0].x, pc[0].y);
    pc.slice(1).forEach(c => ctx.lineTo(c.x, c.y));
    ctx.closePath(); ctx.fill();
  }
  // creases
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
  [146, 452, 470].forEach(yy => {
    const a = P(-40, yy, 0), b = P(40, yy, 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  });
  // stumps
  drawStumps3D(P, 0, 116, false);
  drawStumps3D(P, 0, 486, G && G.stumpsBroken);
  return { cam, P };
}
function drawStumps3D(P, wx, wy, broken) {
  ctx.strokeStyle = '#f3e9d2'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const a = P(wx + i * 5, wy, 0), b = P(wx + i * 5, wy, 22);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  if (broken) {
    const a = P(wx - 8, wy, 20), b = P(wx + 14, wy + 10, 4);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
}
function drawFig3D(P, wx, wy, color, r, isBatter, opts) {
  opts = opts || {};
  const base = P(wx, wy, 0), top = P(wx, wy, 50);
  if (!base || !top) return;

  // When the Three.js renderer is ready, queue this figure for the WebGL pass and
  // skip the 2D drawing entirely (the WebGL canvas sits on top of the 2D one).
  if (webglActive()) {
    webglRenderer.pushFigure({
      x: wx, y: wy, kit: color, isBatter,
      phase: opts.phase || 0,
      swing: opts.swing || 0,
      swinging: !!opts.swinging,
      running: opts.running,
      crouch: opts.crouch,
    });
    return;
  }

  const u = base.s; // screen px per world unit at this depth
  const bx = base.x, by = base.y;
  const ph = opts.phase || 0; // animation phase
  const run = opts.running ? 1 : 0;
  const swing = opts.swing || 0; // 0..1 batter swing progress
  const kit = color;
  const dark = '#16222f', skin = '#e8c9a0';
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(bx, by, Math.max(1, 11 * u), Math.max(0.5, 4.5 * u), 0, 0, Math.PI * 2); ctx.fill();
  // crouch factor (keeper/slip): squash the whole upper body down a bit
  const crouch = opts.crouch ? 0.72 : 1;
  const cy = (v) => by - (by - v) * crouch;
  // stride offset for legs while running
  const stride = run ? Math.sin(ph) * 6 : 0;
  // --- legs (skin + socks + shoes) ---
  const hipY = cy(by - 16 * u);
  const legs = [[-4.5, -stride], [4.5, stride]];
  legs.forEach(([lx, st]) => {
    const footX = bx + (lx + st * 0.6) * u, footY = by + Math.min(0, -Math.abs(st) * 0.25) * u * 0.4;
    // leg
    ctx.strokeStyle = skin; ctx.lineWidth = Math.max(1.5, 4.2 * u); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + lx * u, hipY); ctx.lineTo(footX, footY - 3 * u); ctx.stroke();
    // sock
    ctx.strokeStyle = '#e9eef2'; ctx.lineWidth = Math.max(1.2, 3.8 * u);
    ctx.beginPath(); ctx.moveTo((bx + lx * u + footX) / 2, (hipY + footY) / 2 + 2 * u); ctx.lineTo(footX, footY - 3 * u); ctx.stroke();
    // shoe
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(footX + (lx > 0 ? 1.2 : -1.2) * u, footY, 4.2 * u, 2.4 * u, 0, 0, Math.PI * 2); ctx.fill();
  });
  // --- shorts ---
  ctx.fillStyle = dark;
  const shortTop = hipY - 5 * u;
  roundRectPath(bx - 8.5 * u, shortTop, 17 * u, 9 * u, 3 * u); ctx.fill();
  // --- torso (jersey) ---
  const shY = cy(by - 33 * u);
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.moveTo(bx - 9.5 * u, shortTop + 1 * u);
  ctx.lineTo(bx - 8.5 * u, shY + 2 * u);
  ctx.quadraticCurveTo(bx, shY - 1.5 * u, bx + 8.5 * u, shY + 2 * u);
  ctx.lineTo(bx + 9.5 * u, shortTop + 1 * u);
  ctx.closePath(); ctx.fill();
  // jersey number patch
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillRect(bx - 2.2 * u, shY + 8.5 * u, 4.4 * u, 3 * u);
  // --- arms ---
  const armSwing = run ? Math.sin(ph + Math.PI) * 5 : 0;
  ctx.strokeStyle = kit; ctx.lineWidth = Math.max(1.6, 4.4 * u); ctx.lineCap = 'round';
  if (isBatter) {
    // both hands on the bat
    const handY = cy(by - 24 * u);
    ctx.beginPath(); ctx.moveTo(bx - 8 * u, shY + 6 * u); ctx.lineTo(bx - 2.5 * u, handY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 8 * u, shY + 6 * u); ctx.lineTo(bx + 2.5 * u, handY); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(bx - 8.5 * u, shY + 6 * u); ctx.lineTo(bx - 12.5 * u - armSwing * u, cy(shY + 16 * u)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 8.5 * u, shY + 6 * u); ctx.lineTo(bx + 12.5 * u + armSwing * u, cy(shY + 16 * u)); ctx.stroke();
  }
  // --- head ---
  const headR = 8.2 * u;
  const headX = bx, headY = cy(by - 43 * u);
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(headX, headY, headR, 0, Math.PI * 2); ctx.fill();
  // helmet / cap (team colour for fielders, dark navy for batter)
  const helmet = isBatter ? '#1b2a3d' : kit;
  ctx.fillStyle = helmet;
  ctx.beginPath(); ctx.arc(headX, headY - headR * 0.18, headR * 1.03, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath(); ctx.fill();
  // helmet brim
  ctx.fillStyle = isBatter ? '#101a26' : 'rgba(0,0,0,.25)';
  ctx.fillRect(headX - headR * 1.02, headY - headR * 0.24, headR * 2.04, Math.max(1, headR * 0.22));
  // tiny face details
  ctx.fillStyle = '#2b1c12';
  ctx.beginPath(); ctx.arc(headX - headR * 0.32, headY + headR * 0.12, Math.max(0.6, headR * 0.09), 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(headX + headR * 0.32, headY + headR * 0.12, Math.max(0.6, headR * 0.09), 0, Math.PI * 2); ctx.fill();
  // --- bat (batter only) ---
  if (isBatter) {
    const handX = bx + 2.5 * u, handY = cy(by - 24 * u);
    // swing rotates the bat from raised behind to through the line
    const ang = -2.25 + swing * 2.5 + (opts.idle ? Math.sin(ph) * 0.05 : 0);
    const L = 17 * u;
    const tipX = handX + Math.cos(ang) * L, tipY = handY + Math.sin(ang) * L;
    ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = Math.max(1.6, 3.2 * u); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
    // blade
    ctx.strokeStyle = '#f3e9d2'; ctx.lineWidth = Math.max(2.4, 6 * u);
    ctx.beginPath(); ctx.moveTo(handX + Math.cos(ang) * L * 0.55, handY + Math.sin(ang) * L * 0.55); ctx.lineTo(tipX, tipY); ctx.stroke();
    // hands
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(handX, handY, Math.max(1, 2.6 * u), 0, Math.PI * 2); ctx.fill();
  }
}
function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawControlRing(P, wx, wy) {
  const c = P(wx, wy, 0);
  if (!c) return;
  ctx.strokeStyle = 'rgba(215,254,67,.85)'; ctx.lineWidth = Math.max(1.5, 3 * c.s);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.max(3, 13 * c.s), Math.max(2, 6 * c.s), 0, 0, Math.PI * 2); ctx.stroke();
}
function drawReplayBall(now, P) {
  if (G.phase !== 'replay' || !G.replay) return;
  const a = G.replay;
  // slow motion: 2.6x slower than the original hit animation
  const dur = (a.kind === 'six' ? 1000 : a.kind === 'four' ? 900 : 620) * 2.4;
  const u = clamp((now - G.replayStart) / dur, 0, 1);
  const x = a.x0 + (a.x1 - a.x0) * u;
  const y = a.y0 + (a.y1 - a.y0) * u;
  let h;
  if (a.fly) h = Math.sin(u * Math.PI) * 150 + u * 60;
  else if (a.kind === 'four') h = 6 + Math.sin(u * Math.PI) * 8;
  else if (a.kind === 'wicket' && a.x1 !== a.x0) h = Math.sin(u * Math.PI) * 85;
  else h = 10;
  const w = P ? P(x - PITCH_X, y, h) : null;
  if (P && w) {
    const sh = P(x - PITCH_X, y, 0);
    if (sh) {
      const k = clamp(1 - h / 160, 0.25, 1);
      ctx.fillStyle = 'rgba(0,0,0,' + (0.25 * k) + ')';
      ctx.beginPath(); ctx.ellipse(sh.x, sh.y, Math.max(1, 4 * sh.s * k), Math.max(0.6, 2 * sh.s * k), 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(2, 5.5 * w.s), 0, Math.PI * 2); ctx.fill();
  } else if (!P) {
    // 2D top-down replay ball
    const drop = a.fly ? Math.sin(u * Math.PI) * 90 : a.kind === 'four' ? Math.sin(u * Math.PI) * 8 : Math.sin(u * Math.PI) * 40;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    line(a.x0, a.y0, x, y - drop);
    ctx.fillStyle = '#fff';
    circle(x, y - drop, a.fly ? 5 + Math.sin(u * Math.PI) * 4 : 5);
  }
  // REPLAY tag
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7,17,28,.78)';
  roundRect(W / 2 - 64, 16, 128, 28, 8); ctx.fill();
  ctx.fillStyle = '#d7fe43'; ctx.font = '800 13px system-ui';
  ctx.fillText('◉ REPLAY', W / 2, 35);
  ctx.textAlign = 'center';
}
function drawScene3DBall(now, scene) {
  const { P } = scene;
  // delivery ball: ballPos works in old screen space; map into world coords
  if (G.phase === 'flight') {
    const bp = ballPos(now);
    if (bp) {
      const p = clamp((now - G.releaseTime) / (G.hitTime - G.releaseTime), 0, 1.15);
      const height = deliveryHeight(G.del, p);
      const w = P(bp.x - PITCH_X, bp.y, height);
      if (w) {
        // pitch mark
        if (bp.phase === 'b' && bp.u < 0.5 && G.del) {
          const m = P(G.del.px - PITCH_X, G.del.py, 0);
          if (m) {
            ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(2, 6 * m.s), 0, Math.PI * 2); ctx.stroke();
          }
        }
        // ground shadow directly below the ball
        const sh = P(bp.x - PITCH_X, bp.y, 0);
        if (sh) {
          const k = clamp(1 - height / 140, 0.25, 1);
          ctx.fillStyle = 'rgba(0,0,0,' + (0.3 * k) + ')';
          ctx.beginPath(); ctx.ellipse(sh.x, sh.y, Math.max(1, 4 * sh.s * k), Math.max(0.6, 2 * sh.s * k), 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(2, 5 * w.s), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d33'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1.2, 3 * w.s), 0.4, 2.4); ctx.stroke();
      }
    }
  }
  // hit ball
  if (G.ballAnim && G.phase === 'result') {
    const a = G.ballAnim;
    const u = clamp((now - a.t0) / a.dur, 0, 1);
    const x = a.x0 + (a.x1 - a.x0) * u;
    const y = a.y0 + (a.y1 - a.y0) * u;
    // height profile: sixes sail high and drop, fours skid along the turf, catches loft
    let h;
    if (a.fly) h = Math.sin(u * Math.PI) * 150 + u * 60;
    else if (a.kind === 'four') h = 6 + Math.sin(u * Math.PI) * 8;
    else if (a.kind === 'wicket' && a.x1 !== a.x0) h = Math.sin(u * Math.PI) * 85;
    else if (a.kind === 'runs') h = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 26;
    else if (a.kind === 'wicket') h = 10;
    else h = 8;
    if (u >= 1) a.gone = a.fly;
    if (!a.gone) {
      const w = P(x - PITCH_X, y, h);
      const sh = P(x - PITCH_X, y, 0);
      if (sh) {
        const k = clamp(1 - h / 160, 0.25, 1);
        ctx.fillStyle = 'rgba(0,0,0,' + (0.28 * k) + ')';
        ctx.beginPath(); ctx.ellipse(sh.x, sh.y, Math.max(1, 4 * sh.s * k), Math.max(0.6, 2 * sh.s * k), 0, 0, Math.PI * 2); ctx.fill();
      }
      if (w) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(2, 5 * w.s), 0, Math.PI * 2); ctx.fill();
      }
    } else if (u < 1.15) {
      const w = P(a.x1 - PITCH_X, a.y1, 80);
      if (w) {
        ctx.fillStyle = 'rgba(255,255,255,' + (1 - (u - 1) / 0.15) * 0.6 + ')';
        ctx.beginPath(); ctx.arc(w.x, w.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
function drawScene3DPlayers(scene, now) {
  const { P, cam } = scene;
  const inn = G.innings;
  const batColor = inn.bat.kit || inn.bat.color;
  const bowlColor = inn.bowl.kit || inn.bowl.color;
  const keeperColor = bowlColor;
  const depthOf = (wx, wy) => worldToCam(wx, wy, 0, cam).z;
  const items = [];
  // bowler: runs in during runup, gentle idle bob otherwise
  const running = G.phase === 'runup' || (G.phase === 'flight' && now - G.releaseTime < 260);
  const runPhase = running ? (now * 0.02) : (now * 0.004);
  items.push({ d: depthOf(0, G.bowlerY), fn: () => drawFig3D(P, 0, G.bowlerY, bowlColor, 9, false, { running, phase: runPhase }) });
  // non-striker (walks down the pitch slightly during the ball, sprints on a run)
  const nsRun = G.phase === 'result' && G.ballAnim && G.ballAnim.kind === 'runs';
  const nsOff = nsRun ? Math.min(30, (now - G.ballAnim.t0) * 0.03) : 0;
  items.push({ d: depthOf(22, 160 - nsOff), fn: () => drawFig3D(P, 22, 160 - nsOff, batColor, 7, false, { phase: nsRun ? now * 0.02 : now * 0.004, running: nsRun }) });
  // striker: live swing from the button press; replay restarts that stroke from the replay clock
  let swing = 0, swinging = false;
  const shotPhase = G.phase === 'flight' || G.phase === 'result' || G.phase === 'replay';
  if (shotPhase && G.swung && !G.leaveIntent && G.swingAt) {
    const swingClock = G.phase === 'replay' ? G.replayStart : G.swingAt;
    const swingDur = G.phase === 'replay' ? 900 : 420;
    swing = clamp((now - swingClock) / swingDur, 0, 1);
    swinging = true;
  }
  // striker leaves the crease when a run is taken
  const stRun = G.phase === 'result' && G.ballAnim && G.ballAnim.kind === 'runs';
  const stOff = stRun ? Math.min(46, (now - G.ballAnim.t0) * 0.05) : 0;
  items.push({ d: depthOf(0, BAT_Y - stOff), fn: () => drawFig3D(P, 0, BAT_Y - stOff, batColor, 8, true, { swing, swinging, phase: stRun ? now * 0.02 : now * 0.004, running: stRun, idle: !swinging && !stRun }) });
  // keeper, slip, umpire
  items.push({ d: depthOf(KEEPER_POS.x, KEEPER_POS.y), fn: () => drawFig3D(P, KEEPER_POS.x, KEEPER_POS.y, keeperColor, 7, false, { phase: now * 0.004, crouch: true }) });
  items.push({ d: depthOf(SLIP_POS.x, SLIP_POS.y), fn: () => drawFig3D(P, SLIP_POS.x, SLIP_POS.y, keeperColor, 6.5, false, { phase: now * 0.0035, crouch: true }) });
  items.push({ d: depthOf(UMPIRE_POS.x, UMPIRE_POS.y), fn: () => drawUmpire3D(P, UMPIRE_POS.x, UMPIRE_POS.y) });
  G.fielders.forEach(f => {
    const chasing = Math.hypot(f.tx - f.x, f.ty - f.y) > 3 || Math.hypot(f.hx - f.x, f.hy - f.y) > 12;
    items.push({ d: depthOf(f.x - PITCH_X, f.y), fn: () => drawFig3D(P, f.x - PITCH_X, f.y, bowlColor, 5.5, false, { phase: chasing ? now * 0.02 + f.x : now * 0.003 + f.x, running: chasing }) });
  });
  // control ring under the striker when the human is batting
  if (inn.humanBats) items.push({ d: depthOf(0, BAT_Y) + 1, fn: () => drawControlRing(P, 0, BAT_Y) });
  items.sort((a, b) => b.d - a.d);
  items.forEach(it => it.fn());
}
function drawUmpire3D(P, wx, wy) {
  const base = P(wx, wy, 0), top = P(wx, wy, 48);
  if (!base || !top) return;
  const u = base.s, bx = base.x, by = base.y;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(bx, by, Math.max(1, 9 * u), Math.max(0.5, 4 * u), 0, 0, Math.PI * 2); ctx.fill();
  // legs (dark trousers)
  ctx.strokeStyle = '#1a1f26'; ctx.lineWidth = Math.max(1.5, 4.6 * u); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx - 4 * u, by); ctx.lineTo(bx - 3 * u, by - 16 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 4 * u, by); ctx.lineTo(bx + 3 * u, by - 16 * u); ctx.stroke();
  // long white coat
  ctx.fillStyle = '#eef2f5';
  ctx.beginPath();
  ctx.moveTo(bx - 8 * u, by - 12 * u); ctx.lineTo(bx - 7 * u, by - 36 * u);
  ctx.quadraticCurveTo(bx, by - 38 * u, bx + 7 * u, by - 36 * u);
  ctx.lineTo(bx + 8 * u, by - 12 * u); ctx.closePath(); ctx.fill();
  // head + white hat
  ctx.fillStyle = '#c98d5a';
  ctx.beginPath(); ctx.arc(bx, by - 42 * u, Math.max(1, 6.2 * u), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6f7f8';
  ctx.beginPath(); ctx.arc(bx, by - 43.5 * u, Math.max(1, 6.4 * u), Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(bx - 6.8 * u, by - 44 * u, 13.6 * u, Math.max(1, 1.6 * u));
}

function draw(now) {
  if (!$('#screen-game').classList.contains('active')) return;
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const glCanvas = document.getElementById('cv-webgl');
  if (G && S.camera === '3d') {
    const scene = drawScene3D(now);
    if (scene) {
      drawScene3DPlayers(scene, now);
      if (G.phase === 'replay') drawReplayBall(now, scene.P); else drawScene3DBall(now, scene);
      if (webglActive()) webglRender(now, scene.cam);
      if (glCanvas) glCanvas.style.display = webglActive() ? 'block' : 'none';
    }
    drawUI(now);
    drawParticles();
    return;
  }
  if (glCanvas) glCanvas.style.display = 'none';
  drawField();
  if (G) {
    drawPlayers(now);
    if (G.phase === 'replay') drawReplayBall(now, null); else drawBall(now);
    drawUI(now);
  }
  drawParticles();
}
function drawField() {
  // night stadium: stands, crowd, then the playing surface
  ctx.fillStyle = '#070b10';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#151c26';
  ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 478, 298, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 220; i++) {
    const a = i * 2.399963;
    const ring = 0.9 + (i % 5) * 0.018;
    const x = W / 2 + Math.cos(a) * 452 * ring;
    const y = H / 2 + Math.sin(a) * 278 * ring;
    ctx.fillStyle = i % 7 === 0 ? 'rgba(232,196,96,.55)' : i % 3 === 0 ? 'rgba(210,220,230,.28)' : 'rgba(120,140,160,.22)';
    ctx.fillRect(x, y, 2, 2);
  }
  const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 500);
  g.addColorStop(0, '#1d7a42'); g.addColorStop(0.72, '#146334'); g.addColorStop(1, '#0d4526');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 452, 278, 0, 0, Math.PI * 2); ctx.fill();
  // mown bands
  ctx.save();
  ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 452, 278, 0, 0, Math.PI * 2); ctx.clip();
  for (let y = 20; y < H; y += 28) {
    ctx.fillStyle = ((y / 28) | 0) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
    ctx.fillRect(0, y, W, 14);
  }
  ctx.restore();
  // floodlight wash
  const fl = ctx.createRadialGradient(80, 20, 10, 80, 40, 280);
  fl.addColorStop(0, 'rgba(255,244,210,.16)'); fl.addColorStop(1, 'rgba(255,244,210,0)');
  ctx.fillStyle = fl; ctx.fillRect(0, 0, W, H);
  const fr = ctx.createRadialGradient(W - 80, 20, 10, W - 80, 40, 280);
  fr.addColorStop(0, 'rgba(255,244,210,.16)'); fr.addColorStop(1, 'rgba(255,244,210,0)');
  ctx.fillStyle = fr; ctx.fillRect(0, 0, W, H);
  // sight screens
  ctx.fillStyle = '#f4f1e8';
  ctx.fillRect(PITCH_X - 28, 8, 56, 16);
  ctx.fillRect(PITCH_X - 28, H - 24, 56, 16);
  // boundary rope
  ctx.strokeStyle = '#f3efe4'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 452, 278, 0, 0, Math.PI * 2); ctx.stroke();
  // 30-yard circle
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 300, 190, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // pitch
  const pg = ctx.createLinearGradient(0, 90, 0, 510);
  pg.addColorStop(0, '#caa96b'); pg.addColorStop(1, '#b8955a');
  ctx.fillStyle = pg;
  roundRect(PITCH_X - 40, 92, 80, 416, 8); ctx.fill();
  // creases
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
  line(PITCH_X - 40, 146, PITCH_X + 40, 146);
  line(PITCH_X - 40, 452, PITCH_X + 40, 452);
  line(PITCH_X - 40, 470, PITCH_X + 40, 470);
  // stumps
  drawStumps(PITCH_X, STUMP_BOWL_Y, false);
  drawStumps(PITCH_X, STUMP_BAT_Y, G && G.stumpsBroken);
}
function drawStumps(x, y, broken) {
  ctx.save();
  ctx.translate(x, y);
  if (broken) ctx.rotate(0.5);
  ctx.fillStyle = '#f3e9d2';
  for (let i = -1; i <= 1; i++) ctx.fillRect(i * 5 - 1.5, -8, 3, 16);
  ctx.fillRect(-6, -11, 12, 3);
  ctx.restore();
}
function drawPlayers(now) {
  const inn = G.innings;
  const batColor = inn.bat.kit || inn.bat.color;
  const bowlColor = inn.bowl.kit || inn.bowl.color;
  // keeper, slip, umpire (2D top-down)
  ctx.fillStyle = bowlColor;
  circle(PITCH_X + KEEPER_POS.x, KEEPER_POS.y, 6);
  circle(PITCH_X + SLIP_POS.x, SLIP_POS.y, 5.5);
  circle(PITCH_X + UMPIRE_POS.x, UMPIRE_POS.y, 6.5);
  ctx.fillStyle = '#eef2f5';
  circle(PITCH_X + UMPIRE_POS.x, UMPIRE_POS.y - 2, 4);
  // bowler
  ctx.fillStyle = bowlColor;
  circle(PITCH_X, G.bowlerY, 9);
  // non-striker
  ctx.fillStyle = batColor;
  circle(PITCH_X + 26, 150, 7);
  // striker
  circle(PITCH_X, BAT_Y + 6, 8);
  // bat
  ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  line(PITCH_X + 8, BAT_Y + 2, PITCH_X + 16, BAT_Y - 14);
  // fielders
  ctx.fillStyle = bowlColor;
  G.fielders.forEach(f => circle(f.x, f.y, 5.5));
}
function ballPos(now) {
  const d = G.del;
  if (!d) return null;
  const p = clamp((now - G.releaseTime) / (G.hitTime - G.releaseTime), 0, 1.15);
  if (p <= 0.55) {
    const u = p / 0.55;
    // swing: lateral drift in the AIR before pitching (outswing/inswing), sin curve
    const sw = (d.swingX || 0) * Math.sin(u * Math.PI);
    return { x: RELEASE.x + (d.px - RELEASE.x) * u + sw, y: RELEASE.y + (d.py - RELEASE.y) * u, phase: 'a', u };
  }
  const u = (p - 0.55) / 0.45;
  const cx = (d.px + d.endX) / 2 + d.drift * 0.8;
  const cy = (d.py + BAT_Y) / 2;
  // seam movement: after pitching the ball deviates off the deck by the drift
  const x = (1 - u) * (1 - u) * d.px + 2 * (1 - u) * u * cx + u * u * d.endX;
  const y = (1 - u) * (1 - u) * d.py + 2 * (1 - u) * u * cy + u * u * (BAT_Y - 6);
  return { x, y, phase: 'b', u };
}
function drawBall(now) {
  const inn = G.innings;
  // delivery ball
  if (G.phase === 'flight' || (G.phase === 'result' && G.ballAnim && !G.ballAnim.gone)) {
    if (G.phase === 'flight') {
      const bp = ballPos(now);
      if (bp) {
        const p = clamp((now - G.releaseTime) / (G.hitTime - G.releaseTime), 0, 1.15);
        const height = deliveryHeight(G.del, p);
        // pitch mark after phase a
        if (bp.phase === 'b' && bp.u < 0.5) {
          ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(G.del.px, G.del.py, 6, 0, Math.PI * 2); ctx.stroke();
        }
        // shadow stays on the ground; ball lifts by height
        const lift = height * 0.45;
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath(); ctx.ellipse(bp.x + 3, bp.y + 5, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        circle(bp.x, bp.y - lift, 5);
        // seam
        ctx.strokeStyle = '#d33'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(bp.x, bp.y - lift, 3, 0.4, 2.4); ctx.stroke();
      }
    }
  }
  // hit ball
  if (G.ballAnim && G.phase === 'result') {
    const a = G.ballAnim;
    const u = clamp((now - a.t0) / a.dur, 0, 1);
    const x = a.x0 + (a.x1 - a.x0) * u;
    const y = a.y0 + (a.y1 - a.y0) * u;
    let drop;
    if (a.fly) drop = Math.sin(u * Math.PI) * 90;
    else if (a.kind === 'four') drop = Math.sin(u * Math.PI) * 8;
    else if (a.kind === 'wicket' && a.x1 !== a.x0) drop = Math.sin(u * Math.PI) * 46;
    else drop = Math.sin(u * Math.PI) * 26;
    const r = a.fly ? 5 + Math.sin(u * Math.PI) * 4 : 5;
    if (u >= 1) a.gone = a.fly; // six disappears over the rope
    if (!a.gone) {
      // trail
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
      line(a.x0, a.y0, x, y - drop);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(x, y + 2, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      circle(x, y - drop, r);
    } else if (u < 1.15) {
      // fade six into stands
      ctx.fillStyle = 'rgba(255,255,255,' + (1 - (u - 1) / 0.15) * 0.6 + ')';
      circle(a.x1, a.y1 - 30, 4);
    }
  }
}
function drawUI(now) {
  const inn = G.innings;
  ctx.textAlign = 'center';
  if (inn.humanBats && (G.phase === 'flight' || (G.phase === 'result' && now < G.hitTime + 400))) {
    // timing bar
    const T = TIMING[S.difficulty];
    const x0 = 280, x1 = 680, y = 556, h = 20;
    ctx.fillStyle = 'rgba(7,17,28,.8)';
    roundRect(x0 - 6, y - 6, x1 - x0 + 12, h + 12, 10); ctx.fill();
    ctx.fillStyle = '#16273a';
    roundRect(x0, y, x1 - x0, h, 6); ctx.fill();
    // green zone: from (1 - window/tFlight) to 1 of the bar
    const span = (G.hitTime - G.releaseTime);
    const zoneA = clamp(1 - T.window / span, 0, 1), zoneB = clamp(1 + T.perfect / span * 0.6, 0, 1.06);
    ctx.fillStyle = 'rgba(215,254,67,.35)';
    roundRect(x0 + zoneA * (x1 - x0), y, (zoneB - zoneA) * (x1 - x0), h, 6); ctx.fill();
    ctx.fillStyle = 'rgba(215,254,67,.9)';
    ctx.fillRect(x0 + (x1 - x0) - 2, y - 3, 3, h + 6); // perfect line at hit plane
    // marker
    const p = clamp((now - G.releaseTime) / span, 0, 1.12);
    const mx = x0 + Math.min(p, 1.06) * (x1 - x0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(mx - 2, y - 5, 4, h + 10);
    ctx.fillStyle = '#8fa3b8'; ctx.font = '600 12px system-ui';
    ctx.fillText('SWING WHEN THE MARKER HITS THE LIME LINE', W / 2, y + h + 20);
  }
  if (!inn.humanBats && (G.phase === 'meter_line' || G.phase === 'meter_length')) {
    const isLine = G.phase === 'meter_line';
    const x0 = 180, x1 = 780, y = isLine ? 250 : 300, h = 34;
    ctx.fillStyle = 'rgba(7,17,28,.85)';
    roundRect(x0 - 10, y - 34, x1 - x0 + 20, h + 66, 12); ctx.fill();
    ctx.fillStyle = '#16273a';
    roundRect(x0, y, x1 - x0, h, 8); ctx.fill();
    // zone
    const half = G.meterHalf;
    ctx.fillStyle = 'rgba(215,254,67,.4)';
    roundRect(x0 + clamp(G.meterZone - half, 0, 1) * (x1 - x0), y, half * 2 * (x1 - x0), h, 8); ctx.fill();
    // labels
    ctx.fillStyle = '#eef3f8'; ctx.font = '800 16px system-ui';
    ctx.fillText(isLine ? 'LINE — tap / ENTER to lock' : 'LENGTH — tap / ENTER to lock', W / 2, y - 12);
    if (!isLine) {
      ctx.font = '700 12px system-ui'; ctx.fillStyle = '#8fa3b8';
      if (G.plan === 'bouncer') {
        ctx.fillText('BOUNCER', x0 + 40, y + h + 18);
      } else {
        ctx.fillText('BOUNCER', x0 + 8, y + h + 18);
        ctx.fillText('SHORT', x0 + 110, y + h + 18);
        ctx.fillText('GOOD', x0 + (x1 - x0) * 0.55, y + h + 18);
        ctx.fillText('YORKER', x1 - 46, y + h + 18);
      }
      const zt = lengthFromMeter(G.meterZone);
      ctx.fillStyle = '#d7fe43';
      ctx.fillText(LEN_LABEL[lenClass(zt)] || '', x0 + G.meterZone * (x1 - x0), y + h + 34);
    }
    // marker
    const pos = meterPos(now);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x0 + pos * (x1 - x0) - 2.5, y - 6, 5, h + 12);
  }
  // delivery info
  if (G.del && (G.phase === 'flight' || G.phase === 'result')) {
    ctx.fillStyle = 'rgba(7,17,28,.7)';
    roundRect(16, 14, 190, 30, 8); ctx.fill();
    ctx.fillStyle = '#8fa3b8'; ctx.font = '700 13px ui-monospace, Consolas, monospace'; ctx.textAlign = 'left';
    ctx.fillText(`${G.del.speedKph} kph · ${G.del.type.toUpperCase()} · ${LEN_LABEL[G.del.lengthClass] || G.del.lengthClass}`, 28, 34);
    ctx.textAlign = 'center';
  }
}
function drawParticles() {
  if (!G) return;
  G.particles.forEach(p => {
    ctx.fillStyle = `rgba(243,233,210,${p.life})`;
    ctx.fillRect(p.x, p.y, 3, 3);
  });
  if (G.stumpsBroken && G.particles.length < 12 && G.phase === 'result') {
    for (let i = 0; i < 6; i++) G.particles.push({ x: PITCH_X + rand(-8, 8), y: STUMP_BAT_Y, vx: rand(-3, 3), vy: rand(-4, -1), life: 1 });
  }
}
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------------- career stats & achievements integration ---------------- */
function recordCareerInnings(inn) {
  // human batting side
  if (inn.humanBats) {
    career.matches++;
    inn.roster.forEach(p => {
      if (p.balls === 0 && !p.out) return;
      career.runs += p.runs;
      career.balls += p.balls;
      career.fours += p.fours;
      career.sixes += p.sixes;
      career.outs += p.out ? 1 : 0;
      career.highest = Math.max(career.highest, p.runs);
      if (p.runs >= 50 && p.runs < 100) career.fifties++;
      if (p.runs >= 100) career.hundreds++;
      if (p.out && p.runs === 0) career.ducks++;
    });
  }
  // human bowling side
  if (!inn.humanBats) {
    const b = inn.bowlerStats['You'];
    if (b) {
      career.overs += b.balls / 6;
      career.runsConceded += b.runs;
      career.wickets += b.wkt;
      career.bestBowling = Math.max(career.bestBowling, b.wkt);
      if (b.wkt >= 5) career.wktHauls++;
    }
  }
  saveCareer();
}
function recordMatchAchievements(humanWon, inn1, inn2) {
  unlockAchievement('debut');
  // The Wall: defended without losing a wicket
  if (humanWon && inn1.humanBats && inn1.wkts === 0) unlockAchievement('wall');
  // Goal Stand: won by 5 or fewer
  if (humanWon) {
    const margin = Math.abs(inn1.runs - inn2.runs);
    if (margin <= 5 && margin > 0) unlockAchievement('defend');
    // Cold Blooded: won a chase with 1 ball to spare
    if (!inn1.humanBats && inn2.wkts < inn2.roster.length - 1) {
      const ballsLeft = S.overs * 6 - inn2.legal;
      if (ballsLeft === 1) unlockAchievement('chase');
    }
  }
  saveCareer();
}

/* ---------------- result & scorecard ---------------- */
function showResult() {
  if (!G || !G.firstInnings || !G.innings) return; // match torn down mid-flight
  G.ended = true;
  const inn1 = G.firstInnings, inn2 = G.innings;
  const total1 = inn1.runs, t2 = inn2.runs;
  let title, sub;
  const humanTotal = inn1.humanBats ? total1 : t2;
  const aiTotal = inn1.humanBats ? t2 : total1;
  const wicketsInHand = (inn) => Math.max(0, inn.roster.length - 1 - inn.wkts);
  if (humanTotal > aiTotal) {
    const byWkts = !inn1.humanBats; // chased
    title = 'YOU WIN!';
    sub = byWkts
      ? `${S.human.name} chased it down with ${wicketsInHand(inn2)} wickets in hand.`
      : `${S.human.name} defended ${total1} — won by ${total1 - t2} runs.`;
    sfx.win();
  } else if (humanTotal < aiTotal) {
    title = 'YOU LOSE';
    sub = inn1.humanBats
      ? `${S.ai.name} win by ${wicketsInHand(inn2)} wickets.`
      : `${S.ai.name} defended ${total1} — won by ${aiTotal - humanTotal} runs.`;
    sfx.lose();
  } else {
    title = 'TIE!';
    sub = 'Scores level. Unbelievable scenes.';
    sfx.win();
  }
  $('#result-title').textContent = title;
  $('#result-sub').textContent = sub;
  $('#scorecard').innerHTML = scorecardHTML();
  const humanWon = humanTotal > aiTotal;
  saveRecord(humanWon ? 'W' : humanTotal < aiTotal ? 'L' : 'T', humanTotal, inn1.humanBats ? inn1 : inn2);
  recordCareerInnings(inn1);
  recordCareerInnings(inn2);
  recordMatchAchievements(humanWon, inn1, inn2);
  // mode hook: tournament / season advance (hooks navigate to their own screens)
  const hook = G.ctx && G.ctx.onEnd;
  const mode = G.ctx && G.ctx.mode;
  const hasNext = !!(hook && (mode === 'tournament' || mode === 'season'));
  if (hook) hook(humanWon, inn1, inn2);
  else showScreen('screen-result');
  $('#btn-next-fixture').classList.toggle('hidden', !hasNext);
}
function scorecardHTML() {
  const inns = [G.firstInnings, G.innings];
  let h = '';
  inns.forEach(inn => {
    if (!inn) return;
    const overs = `${Math.floor(inn.legal / 6)}.${inn.legal % 6}`;
    h += `<h3 style="margin:4px 0 8px">${inn.bat.name} <span style="color:var(--dim);font-weight:600">${inn.runs}/${inn.wkts} (${overs} ov)${inn.target ? ' — chasing ' + inn.target : ''}</span></h3>`;
    h += '<table><tr><th>Batter</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th></tr>';
    inn.roster.forEach(p => {
      if (p.balls === 0 && !p.out && p !== inn.striker && p !== inn.nonstriker) return;
      h += `<tr><td>${p.name}${p === inn.striker ? ' *' : ''}${p.out ? ' <span style="color:var(--dim)">' + p.out.split('!')[0] + '</span>' : ''}</td><td class="num">${p.runs}</td><td class="num">${p.balls}</td><td class="num">${p.fours}</td><td class="num">${p.sixes}</td></tr>`;
    });
    h += '</table><table style="margin-top:8px"><tr><th>Bowler</th><th class="num">O</th><th class="num">R</th><th class="num">W</th></tr>';
    Object.entries(inn.bowlerStats).forEach(([name, b]) => {
      h += `<tr><td>${name}</td><td class="num">${Math.floor(b.balls / 6)}.${b.balls % 6}</td><td class="num">${b.runs}</td><td class="num">${b.wkt}</td></tr>`;
    });
    h += '</table><div style="height:14px"></div>';
  });
  return h;
}

/* ---------------- tournaments ---------------- */
const TOUR = {
  state: null, // { teams, stage: 0..2, matches: [[...]], humanIdx }
};
function tourTeamName(t) { return t.name; }
function simMatch(a, b) {
  // simple strength-based simulation for AI-vs-AI bracket games
  const sa = 45 + a.strength * 5, sb = 45 + b.strength * 5;
  const pa = sa / (sa + sb);
  const winA = Math.random() < pa + 0.08; // slight home edge for display order
  return { winner: winA ? a : b, loser: winA ? b : a };
}
function startTournament() {
  // the cup is an 8-team knockout between the clubs in your division
  const pool = teamsInDivision(S.human);
  const field = [S.human, ...pool.filter(t => t !== S.human)];
  // seed 1v8, 2v7, 3v6, 4v5 by strength
  const byStr = [...field].sort((a, b) => b.strength - a.strength);
  const pairs = [[byStr[0], byStr[7]], [byStr[1], byStr[6]], [byStr[2], byStr[5]], [byStr[3], byStr[4]]];
  const qf = pairs.map(([a, b]) => ({ a, b, played: false, winner: null, human: a === S.human || b === S.human }));
  TOUR.state = {
    stage: 0,
    qf,
    sf: null,
    final: null,
    humanIdx: qf.findIndex(m => m.human),
    done: false,
  };
  renderTournament();
  showScreen('screen-tournament');
}
function bracketMatchHTML(m, live) {
  if (!m) return '<div class="bracket-match"><div class="bm-team"><span style="color:var(--dim)">TBD</span></div><div class="bm-team"><span style="color:var(--dim)">TBD</span></div></div>';
  return `<div class="bracket-match${m.played ? ' done' : live ? ' live' : ''}">
      <div class="bm-team ${m.played && m.winner === m.a ? 'winner' : m.played ? 'loser' : ''}"><span>${m.a.name}</span>${m.played ? `<span class="bm-score">${m.a === m.winner ? 'W' : 'L'}</span>` : ''}</div>
      <div class="bm-team ${m.played && m.winner === m.b ? 'winner' : m.played ? 'loser' : ''}"><span>${m.b.name}</span>${m.played ? `<span class="bm-score">${m.b === m.winner ? 'W' : 'L'}</span>` : ''}</div>
    </div>`;
}
function renderTournament() {
  const st = TOUR.state;
  const names = ['Quarter-final', 'Semifinal', 'Final', 'Champion'];
  $('#tour-title').textContent = 'Cup — ' + (st.done ? 'Complete' : names[st.stage]);
  $('#tour-round').textContent = st.done ? '' : (st.stage === 2 ? 'Final' : names[st.stage] + 's');
  const box = $('#bracket');
  box.innerHTML = '';
  const addCol = (title, html) => {
    const col = document.createElement('div');
    col.className = 'bracket-col';
    col.innerHTML = `<h4>${title}</h4>` + html;
    box.appendChild(col);
  };
  addCol('Quarter-final', st.qf.map((m, i) => bracketMatchHTML(m, st.stage === 0 && i === st.humanIdx && !m.played)).join(''));
  addCol('Semifinal', st.sf
    ? st.sf.map((m, i) => bracketMatchHTML(m, st.stage === 1 && i === st.humanIdx && !m.played)).join('')
    : bracketMatchHTML(null) + bracketMatchHTML(null));
  addCol('Final', bracketMatchHTML(st.final, st.stage === 2 && st.final && st.final.human && !st.final.played));
  addCol('Champion', `<div class="bracket-match${st.done ? ' done' : ''}"><div class="bm-team"><span style="color:${st.done ? 'var(--gold)' : 'var(--dim)'}">${st.done ? '🏆 ' + st.champion.name : '—'}</span></div></div>`);
  const next = $('#tour-next');
  const btn = $('#btn-play-next');
  if (st.done) {
    next.innerHTML = `<b>🏆 ${st.champion.name}</b> are champions.`;
    btn.textContent = 'Back to menu';
    btn.onclick = () => { sfx.tap(); showScreen('screen-menu'); };
    btn.disabled = false;
    return;
  }
  const round = st.stage === 0 ? st.qf : st.stage === 1 ? st.sf : [st.final];
  const humanMatch = round.find(m => m && m.human && !m.played);
  if (humanMatch) {
    const label = names[st.stage].toLowerCase();
    next.innerHTML = `Your ${label}: <b>${humanMatch.a.name}</b> vs <b>${humanMatch.b.name}</b>`;
    btn.textContent = 'Play ' + label;
    btn.onclick = () => { sfx.tap(); playTournamentMatch(); };
  } else {
    next.innerHTML = `You are out. Simulate the rest of the ${names[st.stage].toLowerCase()}s.`;
    btn.textContent = 'Simulate round';
    btn.onclick = () => { sfx.tap(); advanceTournament(); };
  }
  btn.disabled = false;
}
function playTournamentMatch() {
  const st = TOUR.state;
  const round = st.stage === 0 ? st.qf : st.stage === 1 ? st.sf : [st.final];
  const match = round.find(m => m && m.human && !m.played);
  if (!match) { advanceTournament(); return; }
  const humanIsIn = match.human;
  if (humanIsIn) {
    // play it for real
    S.human = match.a === S.human ? match.a : match.b;
    S.ai = match.a === S.human ? match.b : match.a;
    S.first = 'toss';
    G = null;
    showScreen('screen-game');
    startMatch();
    if (!G) return; // startMatch deferred on toss overlay
    G.ctx = {
      mode: 'tournament',
      onEnd: (humanWon) => {
        match.played = true;
        match.winner = humanWon ? S.human : S.ai;
        advanceTournament();
      },
    };
  }
}
function advanceTournament() {
  const st = TOUR.state;
  const playRest = (matches) => matches.forEach(m => {
    if (!m.played) {
      const r = simMatch(m.a, m.b);
      m.played = true; m.winner = r.winner;
    }
  });
  if (st.stage === 0) {
    playRest(st.qf);
    const winners = st.qf.map(m => m.winner);
    st.sf = [
      { a: winners[0], b: winners[1], played: false, winner: null, human: winners[0] === S.human || winners[1] === S.human },
      { a: winners[2], b: winners[3], played: false, winner: null, human: winners[2] === S.human || winners[3] === S.human },
    ];
    st.humanIdx = st.sf.findIndex(m => m.human);
    st.stage = 1;
    renderTournament();
    if (st.humanIdx >= 0) {
      const m = st.sf[st.humanIdx];
      toast('You reached the semifinal!', `Against ${m.a === S.human ? m.b.name : m.a.name}`);
    }
  } else if (st.stage === 1) {
    playRest(st.sf);
    const winners = st.sf.map(m => m.winner);
    st.final = { a: winners[0], b: winners[1], played: false, winner: null, human: winners[0] === S.human || winners[1] === S.human };
    st.stage = 2;
    renderTournament();
    if (st.final.human) {
      toast('You reached the final!', `Against ${st.final.a === S.human ? st.final.b.name : st.final.a.name}`);
    }
  } else if (st.stage === 2) {
    if (!st.final.played) {
      const r = simMatch(st.final.a, st.final.b);
      st.final.played = true;
      st.final.winner = r.winner;
    }
    st.champion = st.final.winner || (st.final.a === S.human ? S.human : st.final.b);
    st.done = true;
    if (st.champion === S.human) {
      addTrophy('YORKER Cup', new Date().toISOString().slice(0, 10));
      const tr = loadTrophies();
      unlockAchievement('trophy1');
      if (tr.length >= 3) unlockAchievement('trophy3');
      toast('🏆 CHAMPIONS!', 'The York Cup is yours.');
      sfx.win();
    } else {
      toast('Cup over', `${st.champion.name} lift the trophy.`);
    }
    renderTournament();
  }
  // always land on the bracket screen so the player sees the draw
  showScreen('screen-tournament');
}

/* ---------------- season ---------------- */
const SEASON = { state: null };
function startSeason() {
  // the league season is a round-robin against the other seven clubs in your division
  const others = teamsInDivision(S.human).filter(t => t !== S.human);
  const field = [S.human, ...others];
  // round-robin: 7 opponents, one match each
  const fixtures = field.slice(1).map((opp, i) => ({ week: i + 1, opp, played: false, result: null }));
  SEASON.state = {
    week: 1,
    fixtures,
    table: field.map(t => ({ team: t, p: 0, w: 0, l: 0, t: 0, pts: 0, rf: 0, ra: 0 })),
    done: false,
  };
  window.__seasonTeam = S.human;
  renderSeason();
  showScreen('screen-season');
}
function renderSeason() {
  const st = SEASON.state;
  $('#season-title').textContent = st.done ? 'Season — Complete' : `Season — Week ${st.week} of ${st.fixtures.length}`;
  $('#season-round').textContent = st.done ? '' : 'Every week is a real match';
  // standings
  const sorted = [...st.table].sort((a, b) => b.pts - a.pts || nrr(b) - nrr(a));
  let h = '<h3>Standings</h3><table class="table"><tr><th>#</th><th>Team</th><th class="num">P</th><th class="num">W</th><th class="num">L</th><th class="num">T</th><th class="num">Pts</th><th class="num">NRR</th></tr>';
  sorted.forEach((row, i) => {
    const me = row.team === S.human;
    h += `<tr class="${me ? 'me' : ''}"><td>${i + 1}</td><td>${row.team.name}</td><td class="num">${row.p}</td><td class="num">${row.w}</td><td class="num">${row.l}</td><td class="num">${row.t}</td><td class="num"><b>${row.pts}</b></td><td class="num">${nrr(row).toFixed(2)}</td></tr>`;
  });
  h += '</table>';
  $('#standings').innerHTML = h;
  // fixtures + leadboards
  let f = '<h3>Fixtures</h3><table class="table"><tr><th>Wk</th><th>Opponent</th><th>Result</th></tr>';
  st.fixtures.forEach(fx => {
    f += `<tr class="${fx.week === st.week && !st.done ? 'me' : ''}"><td>${fx.week}</td><td>${fx.opp.name}</td><td>${fx.played ? fx.result : '—'}</td></tr>`;
  });
  f += '</table>';
  // career leadboards (human team focus)
  f += '<div class="leadboard"><h3>Your season</h3><table class="table"><tr><th></th><th class="num">Value</th></tr>' +
    `<tr><td>Runs (career)</td><td class="num">${career.runs}</td></tr>` +
    `<tr><td>Highest</td><td class="num">${career.highest}</td></tr>` +
    `<tr><td>Wickets (career)</td><td class="num">${career.wickets}</td></tr>` +
    `<tr><td>Fifties / Hundreds</td><td class="num">${career.fifties} / ${career.hundreds}</td></tr>` +
    '</table></div>';
  $('#season-fixtures').innerHTML = f;
  // footer
  const next = $('#season-next');
  const btn = $('#btn-play-week');
  if (st.done) {
    const champ = sorted[0];
    const meRow = st.table.find(r => r.team === S.human);
    next.innerHTML = champ.team === S.human
      ? `<b>🏆 Champions!</b> You top the table with ${meRow.pts} pts.`
      : `${champ.team.name} win the league. You finished ${sorted.indexOf(meRow) + 1}${ordinal(sorted.indexOf(meRow) + 1)} with ${meRow.pts} pts.`;
    btn.textContent = 'Back to menu';
    btn.onclick = () => { sfx.tap(); showScreen('screen-menu'); };
    btn.disabled = false;
  } else {
    const fx = st.fixtures[st.week - 1];
    next.innerHTML = `Week ${st.week}: <b>${fx.opp.name}</b> (away)`;
    btn.textContent = 'Play this week';
    btn.disabled = false;
    btn.onclick = () => { sfx.tap(); playSeasonWeek(); };
  }
}
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return s[(v - 20) % 10] || s[v] || s[0]; }
function nrr(row) {
  if (!row.p) return 0;
  return (row.rf - row.ra) / row.p / 6; // rough per-over margin
}
function playSeasonWeek() {
  const st = SEASON.state;
  const fx = st.fixtures[st.week - 1];
  S.human = window.__seasonTeam || TEAMS[0];
  S.ai = fx.opp;
  S.first = 'toss';
  G = null;
  showScreen('screen-game');
  startMatch();
  if (!G) return; // startMatch deferred on toss overlay
  G.ctx = {
    mode: 'season',
    onEnd: (humanWon, inn1, inn2) => {
      finishSeasonWeek(fx, humanWon, inn1, inn2);
    },
  };
}
function finishSeasonWeek(fx, humanWon, inn1, inn2) {
  const st = SEASON.state;
  const me = st.table.find(r => r.team === S.human);
  const them = st.table.find(r => r.team === fx.opp);
  const myRuns = inn1.humanBats ? inn1.runs : inn2.runs;
  const theirRuns = inn1.humanBats ? inn2.runs : inn1.runs;
  [me, them].forEach(r => { r.p++; });
  me.rf += myRuns; me.ra += theirRuns;
  them.rf += theirRuns; them.ra += myRuns;
  if (myRuns > theirRuns) { me.w++; them.l++; me.pts += 2; fx.result = 'W'; }
  else if (myRuns < theirRuns) { them.w++; me.l++; them.pts += 2; fx.result = 'L'; }
  else { me.t++; them.t++; me.pts++; them.pts++; fx.result = 'T'; }
  fx.played = true;
  st.week++;
  if (st.week > st.fixtures.length) {
    st.done = true;
    const sorted = [...st.table].sort((a, b) => b.pts - a.pts || nrr(b) - nrr(a));
    if (sorted[0].team === S.human) {
      addTrophy('Season League', new Date().toISOString().slice(0, 10));
      unlockAchievement('season1');
      toast('🏆 LEAGUE CHAMPIONS!', 'You topped the table.');
      sfx.win();
    }
  } else {
    toast(`Week ${st.week - 1}: ${fx.result}`, `Next up: ${st.fixtures[st.week - 1].opp.name}`);
  }
  renderSeason();
  showScreen('screen-season');
}

/* ---------------- uniforms UI ---------------- */
function renderKitUI() {
  const box = $('#kit-grid');
  if (!box) return;
  box.innerHTML = '';
  const target = $('#kit-team');
  if (target) target.textContent = S.human ? S.human.name : 'Pick a team first';
  TEAMS.forEach(t => {
    const c = document.createElement('button');
    c.className = 'team-card' + (S.human === t ? ' picked' : '');
    c.style.display = 'flex'; c.style.alignItems = 'center'; c.style.gap = '10px';
    c.innerHTML = `<span style="width:18px;height:18px;border-radius:50%;background:${t.kit};display:inline-block;border:2px solid rgba(255,255,255,.3)"></span><span class="t-name" style="font-size:14px">${t.name}</span>`;
    c.onclick = () => { ensureAudio(); sfx.tap(); pickTeam(t); renderKitUI(); };
    box.appendChild(c);
  });
}
$on('#kit-team-sel', 'change', e => {
  const t = TEAMS.find(x => x.short === e.target.value);
  if (t) { S.human = t; renderKitUI(); }
});

/* ---------------- career mode ---------------- */
const CAREER = { state: null };
function newCareerPlayer() {
  return {
    name: 'You',
    team: TEAMS[0],
    season: 1,
    matches: 0, runs: 0, balls: 0, wickets: 0,
    highest: 0, fifties: 0, hundreds: 0,
    morale: 70, form: 0,
    salary: 40, // k per season
    history: [], // per-season summary
  };
}
function loadCareerState() {
  try { return JSON.parse(localStorage.getItem('yorker.careerState.v1')) || null; } catch (e) { return null; }
}
function saveCareerState() {
  try { localStorage.setItem('yorker.careerState.v1', JSON.stringify(CAREER.state)); } catch (e) { }
}
function startCareer(freshTeam) {
  const saved = loadCareerState();
  const useSaved = saved && saved.player && !freshTeam;
  if (useSaved) {
    CAREER.state = saved;
    // re-hydrate team references
    CAREER.state.player.team = TEAMS.find(t => t.short === CAREER.state.player.teamShort) || TEAMS[0];
    if (CAREER.state.offers) CAREER.state.offers.forEach(o => o.team = TEAMS.find(t => t.short === o.teamShort) || TEAMS[0]);
  } else {
    const team = (freshTeam && S.human) ? S.human : TEAMS[0];
    const player = newCareerPlayer();
    player.team = team;
    player.teamShort = team.short;
    CAREER.state = {
      player,
      week: 1,
      fixtures: makeCareerFixtures(team),
      offers: [],
      done: false,
    };
  }
  renderCareer();
  showScreen('screen-career');
}
function makeCareerFixtures(team) {
  const others = teamsInDivision(team).filter(t => t !== team);
  return others.map((opp, i) => ({ week: i + 1, opp, played: false, result: null }));
}
function careerTeamRow() {
  return CAREER.state.fixtures.find(f => f.week === CAREER.state.week) || null;
}
function renderCareer() {
  const st = CAREER.state;
  const p = st.player;
  $('#career-title').textContent = st.done ? 'Career — Retired' : `Career — Season ${p.season}`;
  $('#career-season').textContent = st.done ? '' : `Week ${st.week} of ${st.fixtures.length}`;
  // player card
  const sr = p.balls ? Math.round(p.runs / p.balls * 100) : 0;
  let h = `<div class="career-card">
    <h4>${p.name} <span style="color:var(--dim);font-weight:600">· ${p.team.name}</span></h4>
    <div class="cc-row"><span>Season</span><b>${p.season}</b></div>
    <div class="cc-row"><span>Salary</span><b>${p.salary}k / season</b></div>
    <div class="cc-row"><span>Morale</span><b><span class="morale"><i style="width:${p.morale}%"></i></span> ${p.morale}</b></div>
    <div class="cc-row"><span>Matches</span><b>${p.matches}</b></div>
    <div class="cc-row"><span>Runs</span><b>${p.runs} (${p.balls} balls, SR ${sr})</b></div>
    <div class="cc-row"><span>Highest</span><b>${p.highest}</b></div>
    <div class="cc-row"><span>50s / 100s</span><b>${p.fifties} / ${p.hundreds}</b></div>
    <div class="cc-row"><span>Wickets</span><b>${p.wickets}</b></div>
  </div>`;
  if (p.history.length) {
    h += '<div class="career-card"><h4>Season history</h4>';
    p.history.forEach(s => {
      h += `<div class="cc-row"><span>S${s.season} · ${s.team}</span><b>${s.runs} runs · ${s.wickets} wkts · ${s.salary}k</b></div>`;
    });
    h += '</div>';
  }
  $('#career-player').innerHTML = h;
  // offers
  const ob = $('#career-offers');
  if (st.offers.length) {
    let oh = '<h3 style="margin:2px 0 8px;font-size:15px;color:var(--dim);text-transform:uppercase;letter-spacing:.08em">Contract offers</h3>';
    st.offers.forEach((o, i) => {
      oh += `<div class="offer-card ${o.accepted ? 'accepted' : ''}">
        <div class="oc-info">
          <div class="oc-team">${o.team.name}</div>
          <div class="oc-detail">${o.salary}k / season · ${o.reason}</div>
        </div>
        ${o.accepted ? '<span style="color:var(--lime);font-weight:800">Signed ✓</span>' :
          `<button class="btn btn-primary" data-offer="${i}">Sign</button>
           <button class="btn" data-reject="${i}">Reject</button>`}
      </div>`;
    });
    ob.innerHTML = oh;
    ob.querySelectorAll('[data-offer]').forEach(b => b.onclick = () => acceptOffer(+b.dataset.offer));
    ob.querySelectorAll('[data-reject]').forEach(b => b.onclick = () => rejectOffer(+b.dataset.reject));
  } else {
    ob.innerHTML = '<div class="career-card"><h4>Transfers</h4><div class="cc-row"><span style="color:var(--dim)">No offers yet. Strong seasons attract interest from bigger teams — win matches and keep your morale high.</span></div></div>';
  }
  // footer
  const next = $('#career-next');
  const btn = $('#btn-career-play');
  if (st.done) {
    next.innerHTML = `<b>Career complete.</b> ${p.history.length} seasons, ${p.runs} career runs.`;
    btn.textContent = 'New career';
    btn.onclick = () => { sfx.tap(); localStorage.removeItem('yorker.careerState.v1'); startCareer(); };
    btn.disabled = false;
  } else {
    const fx = careerTeamRow();
    next.innerHTML = fx ? `Week ${st.week}: <b>${fx.opp.name}</b>` : 'Season over';
    btn.textContent = 'Play next match';
    btn.disabled = false;
    btn.onclick = () => { sfx.tap(); playCareerMatch(); };
  }
}
function generateOffers() {
  const st = CAREER.state;
  const p = st.player;
  const avg = p.matches ? p.runs / p.matches : 0;
  const winRate = st.fixtures.filter(f => f.played && f.result === 'W').length / Math.max(1, st.fixtures.filter(f => f.played).length);
  st.offers = [];
  // big teams interested if you're performing
  const candidates = TEAMS.filter(t => t !== p.team && t.strength >= 4);
  if ((avg > 30 || winRate > 0.5) && candidates.length && Math.random() < 0.75) {
    const t = pick(candidates);
    st.offers.push({
      team: t, teamShort: t.short,
      salary: 60 + t.strength * 15 + ri(0, 30),
      reason: avg > 30 ? `Impressed by your ${Math.round(avg)} runs per match` : 'Want a proven winner',
      accepted: false,
    });
  }
  // smaller teams poach if morale is low
  if (p.morale < 40) {
    const small = TEAMS.filter(t => t !== p.team && t.strength <= 3);
    if (small.length) {
      const t = pick(small);
      st.offers.push({
        team: t, teamShort: t.short,
        salary: 35 + t.strength * 10,
        reason: 'A fresh start awaits',
        accepted: false,
      });
    }
  }
}
function acceptOffer(i) {
  const st = CAREER.state;
  const o = st.offers[i];
  if (!o || o.accepted) return;
  o.accepted = true;
  st.player.team = o.team;
  st.player.teamShort = o.team.short;
  st.player.salary = o.salary;
  st.player.morale = clamp(st.player.morale + 15, 0, 100);
  toast('Signed for ' + o.team.name, `${o.salary}k per season`);
  sfx.lock();
  saveCareerState();
  renderCareer();
}
function rejectOffer(i) {
  const st = CAREER.state;
  if (st.offers[i]) { st.offers[i].accepted = true; st.offers.splice(i, 1); }
  sfx.tap();
  saveCareerState();
  renderCareer();
}
function playCareerMatch() {
  const st = CAREER.state;
  const fx = careerTeamRow();
  if (!fx) return;
  S.human = st.player.team;
  S.ai = fx.opp;
  S.first = 'toss';
  G = null;
  showScreen('screen-game');
  startMatch();
  if (!G) return;
  G.ctx = {
    mode: 'career',
    onEnd: (humanWon, inn1, inn2) => finishCareerMatch(fx, humanWon, inn1, inn2),
  };
}
function finishCareerMatch(fx, humanWon, inn1, inn2) {
  const st = CAREER.state;
  const p = st.player;
  const humanInnings = inn1.humanBats ? inn1 : inn2;
  // personal stats from the human team's batting innings
  const batTeam = inn1.humanBats ? inn1.bat : inn2.bat;
  if (batTeam === p.team) {
    const roster = humanInnings.roster;
    const yourBatting = roster[0]; // career player is always the opening batter for simplicity
    p.matches++;
    p.runs += yourBatting.runs;
    p.balls += yourBatting.balls;
    p.highest = Math.max(p.highest, yourBatting.runs);
    if (yourBatting.runs >= 50 && yourBatting.runs < 100) p.fifties++;
    if (yourBatting.runs >= 100) p.hundreds++;
    // wickets as bowler if the human team bowled
    const bowlInnings = inn1.humanBats ? inn2 : inn1;
    if (bowlInnings.bowl === p.team) {
      const you = bowlInnings.bowlerStats['You'];
      if (you) p.wickets += you.wkt;
    }
    // morale & form
    p.morale = clamp(p.morale + (humanWon ? 6 : -8) + (yourBatting.runs >= 30 ? 4 : 0), 5, 100);
  }
  fx.played = true;
  fx.result = humanWon ? 'W' : 'L';
  st.week++;
  if (st.week > st.fixtures.length) {
    // season over
    const wins = st.fixtures.filter(f => f.result === 'W').length;
    p.history.push({ season: p.season, team: p.team.name, runs: p.runs, wickets: p.wickets, salary: p.salary });
    p.season++;
    p.runs = 0; p.balls = 0; p.wickets = 0; p.matches = 0;
    p.salary = Math.round(p.salary * (0.9 + wins * 0.06));
    st.week = 1;
    st.fixtures = makeCareerFixtures(p.team);
    generateOffers();
    if (p.season > 5) {
      st.done = true;
      toast('Career complete', `${p.history.length} seasons in the books.`);
    } else {
      toast(`Season ${p.season - 1} done`, `${wins} wins. ${st.offers.length ? 'You have contract offers!' : 'A new season awaits.'}`);
    }
  }
  saveCareerState();
  renderCareer();
  showScreen('screen-career');
}

/* ---------------- online play (room-code co-op) ---------------- */
const ONLINE = {
  active: false, role: null, code: null,
  peer: null, // BroadcastChannel
  state: null,
};
function onlineChannel(code) {
  if (typeof BroadcastChannel === 'undefined') return null;
  try { return new BroadcastChannel('yorker-room-' + code.toUpperCase()); } catch (e) { return null; }
}
function onlineCreate() {
  if (typeof BroadcastChannel === 'undefined') {
    $('#online-status').innerHTML = '<span class="status-dot off"></span>This browser does not support online rooms.';
    return;
  }
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[ri(0, chars.length - 1)];
  ONLINE.code = code;
  ONLINE.role = 'host';
  ONLINE.peer = onlineChannel(code);
  if (!ONLINE.peer) { $('#online-status').innerHTML = '<span class="status-dot off"></span>Could not open a room channel.'; return; }
  ONLINE.peer.onmessage = e => onlineMessage(e.data);
  $('#online-status').innerHTML =
    `<span class="status-dot wait"></span>Room <b>${code}</b> open. Share the code with a friend — waiting for them to join…`;
  toast('Room created', 'Code: ' + code);
}
function onlineJoin() {
  const input = $('#online-code-input');
  const code = (input && input.value || '').trim().toUpperCase();
  if (code.length !== 6) { $('#online-status').innerHTML = '<span class="status-dot off"></span>Enter the 6-character room code.'; return; }
  if (typeof BroadcastChannel === 'undefined') { $('#online-status').innerHTML = '<span class="status-dot off"></span>This browser does not support online rooms.'; return; }
  ONLINE.code = code;
  ONLINE.role = 'guest';
  ONLINE.peer = onlineChannel(code);
  if (!ONLINE.peer) { $('#online-status').innerHTML = '<span class="status-dot off"></span>Could not join that room.'; return; }
  ONLINE.peer.onmessage = e => onlineMessage(e.data);
  ONLINE.peer.postMessage({ t: 'hello' });
  $('#online-status').innerHTML = `<span class="status-dot wait"></span>Joining room <b>${code}</b>…`;
}
function onlineMessage(m) {
  if (!m || !m.t) return;
  if (m.t === 'hello' && ONLINE.role === 'host') {
    ONLINE.peer.postMessage({ t: 'welcome', host: S.human ? S.human.short : null });
    $('#online-status').innerHTML = `<span class="status-dot on"></span>Friend joined room <b>${ONLINE.code}</b>. Starting match…`;
    setTimeout(() => startOnlineMatch(), 600);
  }
  if (m.t === 'welcome' && ONLINE.role === 'guest') {
    $('#online-status').innerHTML = `<span class="status-dot on"></span>Connected to room <b>${ONLINE.code}</b>. Match starting…`;
    setTimeout(() => startOnlineMatch(), 600);
  }
  if (m.t === 'ball') onlineApplyBall(m);
  if (m.t === 'end') { ONLINE.active = false; toast('Match over', 'Thanks for playing online!'); }
}
function startOnlineMatch() {
  $('#online-modal').classList.add('hidden');
  ONLINE.active = true;
  // host bats first, guest bowls; teams: host picks their team, guest gets the next
  const hostTeam = S.human || TEAMS[0];
  const guestTeam = TEAMS.find(t => t !== hostTeam) || TEAMS[1];
  S.human = ONLINE.role === 'host' ? hostTeam : guestTeam;
  S.ai = ONLINE.role === 'host' ? guestTeam : hostTeam;
  S.first = ONLINE.role === 'host' ? 'bat' : 'bowl';
  G = null;
  showScreen('screen-game');
  startMatch();
  if (G) G.ctx = { mode: 'online', onEnd: () => { if (ONLINE.peer) ONLINE.peer.postMessage({ t: 'end' }); } };
  toast('Online match', ONLINE.role === 'host' ? 'You bat first.' : 'You bowl first.');
}
function onlineApplyBall(m) {
  // guest receives the host's ball outcome and replays it locally
  if (!G || !G.innings) return;
  if (m.t === 'ball') {
    pushComm('Opponent: ' + (m.text || 'a ball'));
  }
}

/* ---------------- records ---------------- */
function loadRecord() {
  try { return JSON.parse(localStorage.getItem('yorker.record.v1')) || {}; } catch (e) { return {}; }
}
function saveRecord(res, humanTotal, battingInnings) {
  const r = loadRecord();
  r.matches = (r.matches || 0) + 1;
  r[res === 'W' ? 'wins' : res === 'L' ? 'losses' : 'ties'] = (r[res === 'W' ? 'wins' : res === 'L' ? 'losses' : 'ties'] || 0) + 1;
  r.bestTotal = Math.max(r.bestTotal || 0, humanTotal);
  if (res === 'W') { r.streak = (r.streak || 0) + 1; r.bestStreak = Math.max(r.bestStreak || 0, r.streak); }
  else if (res === 'L') r.streak = 0;
  try { localStorage.setItem('yorker.record.v1', JSON.stringify(r)); } catch (e) { }
}
function showRecord() {
  const r = loadRecord();
  const tr = loadTrophies();
  const ach = loadAchievements();
  const unlocked = ACHIEVEMENTS.filter(a => ach[a.id]).length;
  let h = r.matches
    ? `<p><b>${r.matches}</b> matches — <b style="color:var(--lime)">${r.wins || 0}W</b> / <b style="color:var(--red)">${r.losses || 0}L</b> / ${r.ties || 0}T</p>
       <p>Best total: <b>${r.bestTotal || 0}</b></p>
       <p>Current streak: <b>${r.streak || 0}</b> · Best streak: <b>${r.bestStreak || 0}</b></p>`
    : '<p>No matches yet. Go play one!</p>';
  h += `<h3 style="margin:14px 0 6px">Career</h3>
    <p>Runs: <b>${career.runs}</b> (${career.balls} balls, SR ${career.balls ? Math.round(career.runs / career.balls * 100) : 0}) · Highest: <b>${career.highest}</b></p>
    <p>50s: <b>${career.fifties}</b> · 100s: <b>${career.hundreds}</b> · Ducks: <b>${career.ducks}</b></p>
    <p>Wickets: <b>${career.wickets}</b> in <b>${career.overs.toFixed(1)}</b> overs · Economy: <b>${career.overs ? (career.runsConceded / career.overs).toFixed(1) : '—'}</b> · Best: <b>${career.bestBowling || 0}</b>${career.wktHauls ? ' · ' + career.wktHauls + ' five-fors' : ''}</p>`;
  h += `<h3 style="margin:14px 0 6px">Trophies (${tr.length})</h3>`;
  h += tr.length ? tr.map(t => `<p>🏆 ${t.name} <span style="color:var(--dim)">${t.date}</span></p>`).join('') : '<p style="color:var(--dim)">No silverware yet.</p>';
  h += `<h3 style="margin:14px 0 6px">Achievements (${unlocked}/${ACHIEVEMENTS.length})</h3><div style="display:flex;flex-wrap:wrap;gap:6px">`;
  ACHIEVEMENTS.forEach(a => {
    const on = !!ach[a.id];
    h += `<span class="chip ${on ? 'hot' : ''}" title="${a.desc}">${on ? '🏅' : '🔒'} ${a.name}</span>`;
  });
  h += '</div>';
  $('#record-body').innerHTML = h;
  $('#record-modal').classList.remove('hidden');
}

/* ---------------- screens & input ---------------- */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  if (id === 'screen-game') requestAnimationFrame(fitCanvas);
}
function primaryAction(now) {
  if (!G || G.paused) return;
  ensureAudio();
  if (G.phase === 'replay') { finishReplay(now); return; } // tap to skip the replay
  if (G.phase === 'flight' && G.innings.humanBats) humanSwing(now);
  else if (!G.innings.humanBats) humanBowlingTap(now);
  else if (G.phase === 'result') G.deadline = Math.min(G.deadline, now); // skip ahead
}
document.addEventListener('keydown', e => {
  if (e.code === 'Space') e.preventDefault();
  const now = performance.now();
  if (!$('#screen-game').classList.contains('active')) return;
  if (e.code === 'Space' || e.code === 'Enter') primaryAction(now);
  else if (e.code === 'KeyQ') humanLeave(now);
  else if (/^Digit[1-8]$/.test(e.code) && G && G.innings && G.innings.humanBats) {
    const i = +e.code.slice(5) - 1;
    if (SHOTS[i]) { G.shot = SHOTS[i].id; sfx.tap(); buildChips(); }
  }
});
canvas.addEventListener('pointerdown', e => { e.preventDefault(); primaryAction(performance.now()); });
$on('#btn-swing', 'click', () => primaryAction(performance.now()));
$on('#btn-leave', 'click', () => { ensureAudio(); humanLeave(performance.now()); });
$on('#btn-sound', 'click', () => { soundOn = !soundOn; $('#btn-sound').textContent = soundOn ? 'Sound' : 'Muted'; if (soundOn) { ensureAudio(); sfx.tap(); } });
$on('#btn-quit', 'click', () => {
  if (!G) return;
  G.paused = true;
  overlay('Quit match?', 'This game will not be saved.', [
    { label: 'Keep playing', cls: 'btn-primary', fn: () => { hideOverlay(); G.paused = false; } },
    { label: 'Quit to menu', cls: '', fn: () => { hideOverlay(); G = null; showScreen('screen-menu'); } },
  ]);
});

/* menu */
$on('#sel-diff', 'change', e => S.difficulty = e.target.value);
$on('#sel-format', 'change', e => S.overs = +e.target.value);
$on('#sel-first', 'change', e => S.first = e.target.value);
$on('#btn-play', 'click', () => { ensureAudio(); sfx.tap(); openTeamPick('exhibition'); });
$on('#btn-back-menu', 'click', () => { sfx.tap(); showScreen('screen-menu'); });
$on('#btn-tournament', 'click', () => {
  ensureAudio(); sfx.tap();
  openTeamPick('tournament');
});
$on('#btn-career', 'click', () => {
  ensureAudio(); sfx.tap();
  const saved = loadCareerState();
  if (saved && saved.player && !saved.done) { startCareer(); return; }
  openTeamPick('career');
});
$on('#btn-back-career', 'click', () => { sfx.tap(); showScreen('screen-menu'); });
$on('#btn-online', 'click', () => { ensureAudio(); sfx.tap(); $('#online-modal').classList.remove('hidden'); $('#online-status').innerHTML = ''; });
$on('#btn-online-close', 'click', () => $('#online-modal').classList.add('hidden'));
$on('#btn-online-create', 'click', () => { ensureAudio(); sfx.tap(); onlineCreate(); });
$on('#btn-online-join', 'click', () => { ensureAudio(); sfx.tap(); onlineJoin(); });
$on('#btn-cam', 'click', () => {
  ensureAudio(); sfx.tap();
  S.camera = S.camera === '3d' ? 'top' : '3d';
  $('#btn-cam').textContent = S.camera === '3d' ? '3D' : 'Cam';
  toast('Camera', S.camera === '3d' ? 'Broadcast 3D camera' : 'Top-down camera');
});
$on('#btn-season', 'click', () => {
  ensureAudio(); sfx.tap();
  openTeamPick('season');
});
$on('#btn-back-tour', 'click', () => { sfx.tap(); showScreen('screen-menu'); });
$on('#btn-back-season', 'click', () => { sfx.tap(); showScreen('screen-menu'); });
$on('#btn-help', 'click', () => { ensureAudio(); sfx.tap(); $('#help-modal').classList.remove('hidden'); });
$on('#btn-help-close', 'click', () => $('#help-modal').classList.add('hidden'));
$on('#btn-record', 'click', () => { ensureAudio(); sfx.tap(); showRecord(); });
$on('#btn-record-close', 'click', () => $('#record-modal').classList.add('hidden'));
$on('#btn-trophies', 'click', () => { ensureAudio(); sfx.tap(); showTrophies(); });
$on('#btn-trophies-close', 'click', () => $('#trophies-modal').classList.add('hidden'));
$on('#btn-drs', 'click', () => {
  // manual DRS challenge when the umpire gives you out is handled via overlay;
  // this button is informational/disabled outside that moment
  ensureAudio(); sfx.tap();
  toast('DRS', 'You get one review per innings — use it when the umpire gives you out.');
});

/* team grid */
function teamMatchesFilter(t) {
  if (S.teamFilter !== 'all' && t.division !== S.teamFilter) return false;
  const q = (S.teamSearch || '').trim().toLowerCase();
  if (!q) return true;
  return (t.name + ' ' + t.city + ' ' + t.short).toLowerCase().includes(q);
}
function renderTeamGrid() {
  const grid = $('#team-grid');
  grid.innerHTML = '';
  const list = TEAMS.filter(teamMatchesFilter);
  if (!list.length) {
    grid.innerHTML = '<div class="no-teams">No teams match that search.</div>';
    updatePickHead();
    renderKitRow();
    return;
  }
  list.forEach(t => {
    const c = document.createElement('button');
    c.className = 'team-card';
    const mine = S.human === t, theirs = S.ai === t;
    if (mine) c.classList.add('picked');
    if (theirs) c.style.borderColor = t.color;
    c.innerHTML = `<span class="t-kit" style="background:${t.kit || t.color}"></span>
      <div class="t-name">${t.name}</div>
      <div class="t-info">${t.city} · ${t.short}</div>
      <div class="t-str">${'★'.repeat(t.strength)}${'☆'.repeat(5 - t.strength)} <span class="t-div">${divisionOf(t).short}</span></div>`;
    c.onclick = () => { ensureAudio(); sfx.tap(); pickTeam(t); };
    grid.appendChild(c);
  });
  updatePickHead();
  renderKitRow();
  renderDivChips();
}
function renderDivChips() {
  const box = $('#div-chips');
  if (!box) return;
  box.innerHTML = '';
  const opts = [{ id: 'all', label: 'All ' + TEAMS.length }, ...DIVISIONS.map(d => ({ id: d.id, label: d.short + ' ' + TEAMS.filter(t => t.division === d.id).length }))];
  opts.forEach(o => {
    const c = document.createElement('button');
    c.className = 'chip' + (S.teamFilter === o.id ? ' sel' : '');
    c.textContent = o.label;
    c.onclick = () => { S.teamFilter = S.teamFilter === o.id && o.id !== 'all' ? 'all' : o.id; sfx.tap(); renderTeamGrid(); };
    box.appendChild(c);
  });
}
$on('#team-search', 'input', e => { S.teamSearch = e.target.value; renderTeamGrid(); });
function pickTeam(t) {
  // single-team modes: tournament, season, career — you pick one club only
  if (S.pickMode === 'tournament' || S.pickMode === 'season' || S.pickMode === 'career') {
    S.human = t; S.ai = null;
    updatePickHead(); renderTeamGrid();
    return;
  }
  if (S.pickState === 0) {
    S.human = t; S.ai = null; S.pickState = 1;
  } else {
    if (S.ai === t) { S.ai = null; return; }
    if (S.human === t) { S.human = null; S.pickState = 0; updatePickHead(); renderTeamGrid(); return; }
    S.ai = t; S.pickState = 2;
  }
  updatePickHead(); renderTeamGrid();
}
function updatePickHead() {
  if (S.pickMode === 'career') {
    $('#pick-title').textContent = 'Choose your first club';
    $('#pick-slot').textContent = S.human ? divisionOf(S.human).short + ' · ' + S.human.name : '';
    $('#btn-start').textContent = 'Start career';
    $('#btn-start').disabled = !S.human;
    return;
  }
  if (S.pickMode !== 'exhibition') {
    // single-team modes: tournament, season
    $('#pick-title').textContent = S.pickMode === 'tournament' ? 'Pick your cup team' : 'Pick your league team';
    $('#pick-slot').textContent = S.human ? divisionOf(S.human).short + ' · ' + S.human.name : '';
    $('#btn-start').textContent = S.pickMode === 'tournament' ? 'Start the Cup' : 'Start the season';
    $('#btn-start').disabled = !S.human;
    return;
  }
  $('#pick-title').textContent = S.pickState === 0 ? 'Choose your team' : S.pickState === 1 ? 'Now choose the opposition' : 'Match ready';
  $('#pick-slot').textContent = S.human && S.ai ? `${S.human.short} vs ${S.ai.short}` : S.human ? `You: ${S.human.name}` : '';
  $('#btn-start').textContent = 'Start match';
  $('#btn-start').disabled = !(S.human && S.ai);
}
$on('#btn-start', 'click', () => {
  if (S.pickMode === 'tournament') {
    if (!S.human) return;
    sfx.tap();
    startTournament();
    return;
  }
  if (S.pickMode === 'season') {
    if (!S.human) return;
    sfx.tap();
    startSeason();
    return;
  }
  if (S.pickMode === 'career') {
    if (!S.human) return;
    sfx.tap();
    startCareer(true);
    return;
  }
  if (S.human && S.ai) { sfx.tap(); startMatch(); }
});
function openTeamPick(mode) {
  S.pickMode = mode;
  S.pickState = mode === 'exhibition' ? 0 : 2;
  if (mode === 'exhibition') { S.human = null; S.ai = null; S.teamFilter = 'all'; S.teamSearch = ''; }
  if (mode === 'career') { S.human = null; S.teamFilter = 'all'; S.teamSearch = ''; }
  const search = $('#team-search'); if (search) search.value = '';
  const firstSel = $('#sel-first'); if (firstSel && firstSel.parentElement) firstSel.parentElement.style.display = (mode === 'exhibition') ? '' : 'none';
  renderTeamGrid();
  showScreen('screen-teams');
}

/* result buttons */
$on('#btn-rematch', 'click', () => { sfx.tap(); startMatch(); });
$on('#btn-next-fixture', 'click', () => {
  sfx.tap();
  const hook = G && G.ctx;
  if (hook && hook.mode === 'tournament') { renderTournament(); showScreen('screen-tournament'); }
  else if (hook && hook.mode === 'season') { renderSeason(); showScreen('screen-season'); }
  else showScreen('screen-menu');
});
$on('#btn-newmatch', 'click', () => { sfx.tap(); openTeamPick('exhibition'); });
$on('#btn-menu', 'click', () => { sfx.tap(); showScreen('screen-menu'); });

/* ---------------- WebGL 3D character rendering ---------------- */
// Filled in by webglStart() once Three.js + GLBs are loaded (see webgl-threejs-boot.js).
let webglRenderer = null;

function webglActive() {
  return !!(useWebGL && webglRenderer && webglRenderer.ready);
}

// Called by the boot script after Three.js + GLTFLoader + webgl-threejs.js are loaded.
window.__startYorkerWebGL = async function () {
  const glCanvas = document.getElementById('cv-webgl');
  if (!glCanvas || typeof ThreeJSRenderer === 'undefined' || !window.THREE) return;
  const r = new ThreeJSRenderer(glCanvas);
  await r.init();
  webglRenderer = r;
  window.threeJSRenderer = r;
  console.log('YORKER: Three.js WebGL renderer ready');
};

// Called at the end of each 3D draw pass (see draw()).
function webglRender(now, cam) {
  if (!webglActive()) return;
  const glCanvas = document.getElementById('cv-webgl');
  if (!glCanvas) return;
  // Align the WebGL canvas exactly over the 2D canvas (same position + size on screen)
  const r = canvas.getBoundingClientRect();
  const stage = glCanvas.parentElement;
  const pr = stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
  glCanvas.style.left = (r.left - pr.left) + 'px';
  glCanvas.style.top = (r.top - pr.top) + 'px';
  glCanvas.style.width = r.width + 'px';
  glCanvas.style.height = r.height + 'px';
  webglRenderer.syncSize(canvas.width, canvas.height);
  webglRenderer.renderFrame(cam, W, H);
  webglRenderer.queue.length = 0; // consumed
}

/* ---------------- main loop ---------------- */
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (now - lastT < 16) return; // ~60fps cap
  lastT = now;
  tick(now);
  draw(now);
}
requestAnimationFrame(loop);
fitCanvas();