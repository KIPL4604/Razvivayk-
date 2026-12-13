// All gameplay uses one logical arena regardless of aspect ratio. Height is measured
// from the floor upwards. Only the renderer stretches spacing between platforms.
export const DT = 1 / 60;
export const WIDTH = 420;
export const STAGES = [
  {
    name: 'Лапшичная', reward: 'Обод готов', interval: 2.45,
    platforms: [[80, 57, 98], [334, 57, 98], [208, 116, 100], [100, 175, 76]],
    parts: [[59, 0], [358, 57], [208, 116], [100, 175]]
  },
  {
    name: 'Крыши', reward: 'Сетка готова', interval: 1.94,
    platforms: [[170, 52, 74], [324, 76, 80], [64, 107, 76], [228, 143, 82], [354, 188, 74]],
    parts: [[360, 0], [158, 52], [64, 107], [228, 143], [354, 188]]
  },
  {
    name: 'Соусный цех', reward: 'Дуршлаг в сборе', interval: 1.57,
    platforms: [[89, 55, 74], [321, 55, 72], [206, 117, 78], [69, 173, 68], [348, 182, 68]],
    parts: [[40, 0], [89, 55], [321, 55], [206, 117], [69, 173], [348, 182]]
  }
];

const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export function createRun() {
  const state = {};
  startLevel(state, 0, 0);
  return state;
}

export function startLevel(state, zone, banked) {
  Object.assign(state, {
    phase: 'play', zone, banked, score: banked, hearts: 3, time: 0,
    player: {x: 210, y: 0, vx: 0, vy: 0, face: 1, grounded: true, jumps: 2, grace: 0.1, buffer: 0, immune: 0},
    parts: STAGES[zone].parts.map(([x, y]) => ({x, y, found: false})),
    shots: [], warningIn: 1, volley: 0, caught: 0, chain: 0, streak: 0, events: []
  });
}

function move(s, {dir = 0, jump = false}) {
  const p = s.player;
  p.immune = Math.max(0, p.immune - DT);
  p.vx += clamp(dir * 170 - p.vx, -24, 24);
  if (dir) p.face = dir;
  p.x = clamp(p.x + p.vx * DT, 13, WIDTH - 13);

  // Allow a late ground jump after running off a ledge and an early press before landing.
  if (jump) p.buffer = 0.11;
  if (p.buffer > 0 && p.jumps > 0) {
    p.vy = p.jumps === 2 ? 363 : 337;
    p.grounded = false;
    p.jumps--;
    p.grace = p.buffer = 0;
    s.events.push({kind:'jump', x:p.x, y:p.y});
  }
  p.buffer = Math.max(0, p.buffer - DT);
  p.grace = Math.max(0, p.grace - DT);
  const oldY = p.y;
  p.vy -= 856 * DT;
  p.y += p.vy * DT;
  if (p.y > 236) { p.y = 236; p.vy = 0; }

  // Platforms are one-way. Pick the highest crossed ledge, not the last listed.
  let floor = 0;
  if (p.vy <= 0) {
    for (const [x, y, width] of STAGES[s.zone].platforms) {
      if (oldY >= y && p.y <= y && Math.abs(p.x-x) < width/2 + 6) floor = Math.max(floor, y);
    }
  }
  if (p.y <= floor) {
    p.y = floor;
    p.vy = 0;
    p.grounded = true;
    p.jumps = 2;
    p.grace = 0.1;
  } else {
    p.grounded = false;
    if (p.grace === 0) p.jumps = Math.min(1, p.jumps);
  }
}

function collect(s) {
  const p = s.player;
  s.streak = Math.max(0, s.streak - DT);
  for (const part of s.parts) {
    if (part.found || Math.abs(p.x-part.x) > 18 || Math.abs(p.y-part.y) > 23) continue;
    part.found = true;
    s.chain = s.streak > 0 ? Math.min(4, s.chain + 1) : 1;
    s.streak = 2.4;
    s.score += 100 * s.chain;
    s.events.push({kind:'piece', x:part.x, y:part.y, points:100 * s.chain});
  }
  if (s.parts.some(part => !part.found)) return;
  s.score += 100 * s.hearts;
  s.shots = [];
  s.streak = 0;
  s.events.push({kind:'clear'});
  if (s.zone < STAGES.length-1) {
    s.phase = 'clear';
    return;
  }
  s.phase = 'catch';
  s.volley = 0;
  s.warningIn = 1.4;
}

function launch(s) {
  const p = s.player;
  const n = s.volley++;
  if (s.phase === 'catch') {
    // The last phase reverses the hazard: the finished sieve catches the tomatoes.
    const lane = [0.24, 0.72, 0.48, 0.81, 0.17][n % 5];
    s.shots.push({x: WIDTH*lane, y:240, vx:0, vy:-192, warn:0.94});
    s.warningIn = 2.3;
    return;
  }
  const speed = 138 + 25*s.zone;
  const warning = 0.85 - 0.08*s.zone;
  const side = n%2 ? 1 : -1;
  if (s.zone && n%3 === 1) {
    s.shots.push({x:p.x, y:240, vx:0, vy:-speed, warn:warning});
  } else {
    s.shots.push({x:side<0 ? WIDTH : 0, y:p.y+12, vx:side*speed, vy:0, warn:warning});
  }
  if (s.zone === 2 && n%3 === 2) {
    s.shots.push({x:p.x, y:240, vx:0, vy:-speed, warn:warning+0.38});
  }
  s.warningIn = STAGES[s.zone].interval;
}

function updateShots(s) {
  s.warningIn -= DT;
  if (s.warningIn <= 0) launch(s);
  const p = s.player;
  for (const shot of s.shots) {
    if (shot.warn > 0) {
      shot.warn -= DT;
      if (shot.warn <= 0) s.events.push({kind:'fire', x:shot.x, y:shot.y});
      continue;
    }
    shot.x += shot.vx * DT;
    shot.y += shot.vy * DT;
    if (s.phase === 'catch') {
      if (Math.abs(shot.x-p.x) <= 23 && Math.abs(shot.y-p.y-28) <= 12) {
        s.caught++;
        s.score += 250;
        shot.gone = true;
        s.events.push({kind:'piece', x:shot.x, y:shot.y, points:250});
        if (s.caught === 3) {
          s.phase = 'won';
          s.events.push({kind:'won'});
          break;
        }
      }
    } else if (p.immune === 0 && Math.abs(shot.x-p.x) < 14 && Math.abs(shot.y-p.y-12) < 16) {
      shot.gone = true;
      s.hearts--;
      s.streak = 0;
      p.immune = 1.6;
      s.events.push({kind:'hit', x:p.x, y:p.y});
      if (!s.hearts) { s.phase='lost'; break; }
    }
  }
  s.shots = s.shots.filter(v => !v.gone && v.y >= -6 && v.x >= -6 && v.x <= WIDTH+6);
}

// Events are valid for one fixed step. No timers tick behind a result or pause sheet.
export function step(s, keys = {}) {
  if (s.phase !== 'play' && s.phase !== 'catch') return;
  s.events.length = 0;
  s.time += DT;
  move(s, keys);
  if (s.phase === 'play') {
    collect(s);
    if (s.phase !== 'play') return;
  }
  updateShots(s);
}
