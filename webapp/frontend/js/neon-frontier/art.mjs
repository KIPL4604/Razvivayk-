import { WIDTH, HEIGHT } from "./flight.mjs?v=6";
import { SHIP_SPRITES, shipLayout } from "./ships.mjs?v=4";
import { BEAM, PLASMA } from "./guns.mjs?v=1";

export const RENDER_SCALE = 2;
const SHIP_TILE = 48;
const SCOUT = [
  "....rrr....",
  ".r.rrrrr.r.",
  "rrrroorrrrr",
  ".rroooworr.",
  "..rrwwwrr..",
  "...rwrwr...",
  "....r.r....",
];
const WING = [
  "r......r......r",
  "rr....ror....rr",
  "rro..rooor..orr",
  "rroorrooorroorr",
  "r.rrrwwwwwrrr.r",
  "...rrwwwwwrr...",
  "....roowoor....",
  ".....rr.rr.....",
];
const LANCER = [
  "......rrr......",
  "..rr.rrorr.rr..",
  "..orrrrorrrro..",
  "..orrooooorro..",
  "r.orrwwwwwrro.r",
  "rroorrwwwoororr",
  ".rrrroowoorrrr.",
  ".....rowor.....",
  "......ror......",
  ".......o.......",
];

const HOSTILE_COLORS = [
  { r: "#722e53", o: "#d85c81", w: "#ffd0bc" },
  { r: "#7b414d", o: "#e5865e", w: "#ffe1aa" },
  { r: "#56265f", o: "#d673e9", w: "#ffe4fa" },
];
const HULL_COLORS = [
  { dark: "#2b2347", mid: "#554570", light: "#9279a4", panel: "#68578d", hot: "#ff709f", core: "#ffe4cf" },
  { dark: "#432640", mid: "#75475b", light: "#ba7c7c", panel: "#98566c", hot: "#ff9564", core: "#ffe0ad" },
];

function sprite(ctx, rows, colors, x, y, size, flash = false) {
  const left = Math.round(x - rows[0].length * size / 2);
  const top = Math.round(y - rows.length * size / 2);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (!colors[row[i]]) continue;
      ctx.fillStyle = flash ? "#fff3df" : colors[row[i]];
      ctx.fillRect(left + i * size, top + j * size, size, size);
    }
  });
}

function box(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function mirrored(ctx, color, x, y, offset, width, height) {
  box(ctx, color, x - offset - width, y, width, height);
  box(ctx, color, x + offset, y, width, height);
}

// The last gate has no wings: twin pylons surround a rotating, hollow iris.
function gatekeeper(ctx, boss, reduced) {
  const { x, y } = boss;
  const fierce = boss.hp <= boss.maxHp / 2;
  const rim = !reduced && boss.hit > 0 ? "#fff2e1" : "#bda5ff";
  const core = boss.gap !== null ? "#ffc970" : fierce ? "#ff7dba" : "#ce82ff";
  for (const side of [-1, 1]) {
    const pivot = x + side * 33;
    box(ctx, "#231b42", pivot - 12, y - 16, 24, 33);
    box(ctx, "#54418d", pivot - 10, y - 18, 20, 33);
    box(ctx, "#34275f", pivot - 7, y - 24, 14, 46);
    box(ctx, rim, pivot - 6, y - 24, 12, 3);
    box(ctx, "#7760a6", pivot - 4, y - 19, 8, 39);
    box(ctx, "#24153e", pivot - 2, y - 16, 4, 33);
    box(ctx, core, pivot - 1, y - 14, 2, 27);
    for (let i = 0; i < 4; i++) {
      box(ctx, rim, pivot + side * 10 - 2, y - 10 + i * 6, 4, 3);
    }
    box(ctx, core, pivot - 3, y + 18, 6, 5);
  }
  box(ctx, "#382759", x - 29, y - 8, 58, 16);
  box(ctx, rim, x - 29, y - 6, 58, 2);
  box(ctx, core, x - 29, y + 3, 58, 2);
  for (let row = -23; row <= 23; row++) {
    const len = Math.round(Math.sqrt(23 ** 2 - row ** 2));
    box(ctx, "#19122e", x - len, y + row, 2 * len + 1, 1);
  }
  const rotation = reduced ? 0 : boss.age * (fierce ? 1.5 : .6);
  for (let i = 0; i < 72; i++) {
    const angle = i * Math.PI / 36 + rotation;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    if (i % 12 < 10) box(ctx, i % 12 < 7 ? rim : "#6f5497", x + dx * 20 - 1, y + dy * 20 - 1, 3, 3);
    if (i % 18 < 15) box(ctx, core, x + dx * 14, y - dy * 14, 2, 2);
  }
  for (let j = -6; j <= 6; j++) {
    box(ctx, core, x + j, y - 7 + Math.abs(j), 1, 15 - Math.abs(j) * 2);
  }
  box(ctx, "#fff4e7", x - 1, y - 4, 3, 9);
  if (boss.gap === null) return;
  // Dashed guide rails show where the break in the next wave will pass.
  const half = fierce ? 16 : 30;
  ctx.save();
  ctx.globalAlpha = .15;
  box(ctx, "#62cdb3", boss.gap - half, y + 26, half * 2, HEIGHT);
  ctx.globalAlpha = .75;
  for (let py = y + 30; py < HEIGHT; py += 11) {
    mirrored(ctx, "#8de9d6", boss.gap, py, half, 1, 5);
  }
  ctx.restore();
}

function podSprite(ctx, pod, t) {
  const { x, y } = pod;
  const glow = Math.round(14 + Math.sin(t * 5) * 2);
  mirrored(ctx, "#89ffd9", x, y - glow, glow - 4, 5, 1);
  mirrored(ctx, "#89ffd9", x, y + glow, glow - 4, 5, 1);
  for (const bound of [y - glow, y + glow - 4]) mirrored(ctx, "#89ffd9", x, bound, glow, 1, 5);
  box(ctx, "#0b393c", x - 8, y - 9, 17, 18);
  box(ctx, "#6aeeaf", x - 6, y - 10, 13, 20);
  box(ctx, "#174b48", x - 5, y - 7, 11, 14);
  box(ctx, "#d5fff1", x - 1, y - 4, 3, 9);
  box(ctx, "#d5fff1", x - 4, y - 1, 9, 3);
  mirrored(ctx, "#7dcfb2", x, y - 3, 8, 2, 6);
}

function commander(ctx, boss, sector, reduced) {
  if (sector === 2) return gatekeeper(ctx, boss, reduced);
  const { x, y } = boss;
  const c = HULL_COLORS[sector];
  const charging = boss.delay < .22 && boss.age > 1.2;
  const bright = boss.hit > 0 ? "#d7c4cc" : c.light;
  const flare = charging ? c.core : c.hot;
  mirrored(ctx, c.dark, x, y - 10, 19, 30, 20);
  mirrored(ctx, c.mid, x, y - 14, 23, 22, 22);
  mirrored(ctx, c.panel, x, y - 16, 27, 13, 20);
  mirrored(ctx, bright, x, y - 16, 27, 13, 3);
  mirrored(ctx, c.dark, x, y - 5, 34, 12, 14);
  mirrored(ctx, c.mid, x, y + 2, 23, 15, 10);
  mirrored(ctx, bright, x, y + 10, 28, 9, 3);
  mirrored(ctx, flare, x, y + 10, 32, 4, 4);
  box(ctx, c.dark, x - 25, y - 13, 50, 25);
  box(ctx, c.mid, x - 18, y - 20, 36, 36);
  box(ctx, c.panel, x - 12, y - 23, 24, 33);
  box(ctx, bright, x - 12, y - 23, 24, 3);
  mirrored(ctx, bright, x, y - 15, 11, 6, 19);
  box(ctx, c.dark, x - 9, y - 11, 18, 19);
  box(ctx, flare, x - 6, y - 7, 12, 11);
  box(ctx, c.core, x - 3, y - 5, 6, 6);
  box(ctx, c.dark, x - 14, y + 8, 28, 8);
  box(ctx, c.panel, x - 9, y + 12, 18, 8);
  box(ctx, flare, x - 4, y + 16, 8, 3);
  if (sector === 1) {
    mirrored(ctx, c.dark, x, y - 24, 39, 12, 30);
    mirrored(ctx, c.panel, x, y - 27, 42, 6, 26);
    mirrored(ctx, bright, x, y - 27, 42, 6, 4);
    mirrored(ctx, flare, x, y - 14, 44, 3, 9);
    mirrored(ctx, c.dark, x, y + 11, 13, 12, 12);
    mirrored(ctx, bright, x, y + 19, 16, 7, 3);
  }
}

function ring(ctx, x, y, radius, front, colors) {
  for (let i = 0; i < 720; i++) {
    const a = i * Math.PI / 360;
    if ((Math.sin(a) >= 0) !== front) continue;
    for (let band = 0; band < 3; band++) {
      const r = radius * (1.15 + band * .13);
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * (r * .29);
      box(ctx, colors[band], x + u + v * .36, y + v - u * .32, band === 1 ? 2 : 1, 1);
    }
  }
}

function backdrop(sector) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (sector === 2) {
    // Aurora over the arc of a dark moon, lit from behind.
    for (let px = 0; px < WIDTH; px++) {
      const horizon = 251 - Math.sqrt(238 * 238 - (px - 80) ** 2) + 165;
      const curtain = 31 + 21 * Math.sin(px * .027) + 8 * Math.cos(px * .083);
      const veil = 12 + Math.sin(px * .57) * 6 + Math.sin(px * .15) * 8;
      box(ctx, "#191632", px, horizon - curtain - veil - 32, 1, HEIGHT);
      box(ctx, "#18273f", px, horizon - curtain - veil, 1, HEIGHT);
      box(ctx, "#1c3e55", px, horizon - curtain * .45 - veil / 2, 1, HEIGHT);
      box(ctx, "#255e68", px, horizon - 5, 1, 8);
      box(ctx, "#498884", px, horizon, 1, 2);
      box(ctx, "#13142a", px, horizon + 2, 1, HEIGHT);
      if (px % 4 === 0) box(ctx, "#232339", px, horizon + 8 + Math.sin(.14 * px) * 4, 3, 1);
    }
    for (let i = 0; i < 42; i++) {
      const x = i * 6;
      box(ctx, "#322348", x, 259 - x * .26, 6, 2);
      if (i % 5 === 0) {
        box(ctx, "#473159", x - 1, 255 - x * .26, 8, 10);
        box(ctx, "#7a537b", x, 256 - x * .26, 4, 1);
      }
    }
    return canvas;
  }
  const x = sector ? 48 : 188;
  const y = sector ? 244 : 143;
  const radius = sector ? 61 : 55;
  const colors = sector
    ? ["#141326", "#241629", "#321b31", "#48243a", "#583047", "#714252"]
    : ["#0e192b", "#14253b", "#19324a", "#1e3752", "#284762", "#34556e"];
  const ringColors = sector ? ["#332038", "#49293e", "#2f2032"] : ["#22344a", "#344f62", "#1c3146"];
  ring(ctx, x, y, radius, false, ringColors);
  for (let py = -radius; py < radius; py++) {
    for (let px = -radius; px < radius; px++) {
      const nz = 1 - (px ** 2 + py ** 2) / radius ** 2;
      if (nz < 0) continue;
      const light = Math.sqrt(nz) * .52 - px / radius * .34 - py / radius * .38;
      const stripe = Math.sin(py * .26 + px * .047 + Math.sin(px * .16 + py * .06)) * .09;
      const dither = ((px + py) & 1) * .04;
      const band = Math.min(5, Math.max(0, Math.floor((light + stripe + dither + .11) * 8)));
      box(ctx, colors[band], x + px, y + py, 1, 1);
    }
  }
  ring(ctx, x, y, radius, true, ringColors);
  return canvas;
}

function stars() {
  let seed = 710;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({ length: 126 }, (_, i) => ({
    x: Math.floor(random() * WIDTH), y: Math.floor(random() * HEIGHT),
    speed: i < 15 ? 36 : i < 48 ? 18 : 7,
    color: i < 15 ? "#7191a6" : i < 48 ? "#344760" : "#233047",
  }));
}

function plasmaBurst(ctx, burst, reduced) {
  if (burst.age >= .28) return;
  const radius = burst.size * (reduced ? 1 : Math.min(1, .25 + burst.age * 8));
  ctx.save();
  ctx.globalAlpha = (1 - burst.age / .28) * .75;
  ctx.strokeStyle = burst.kind === "rescue" ? "#8bffc6" : PLASMA.edge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const angle = (i + .5) * Math.PI / 4;
    const x = burst.x + Math.cos(angle) * radius;
    const y = burst.y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function effects(ctx, run, reduced) {
  for (const burst of run.bursts) {
    if (burst.kind === "plasma" || burst.kind === "rescue") {
      plasmaBurst(ctx, burst, reduced);
      continue;
    }
    if (reduced) continue;
    const distance = 4 + burst.age * (70 + burst.size);
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.39996 + burst.x;
      const scale = 1 - (i % 4) * .15;
      const color = i % 3 === 0 ? "#ffd69a" : burst.kind === "pilot" ? "#78ecf5" : "#de6291";
      box(ctx, color, burst.x + Math.cos(angle) * distance * scale,
        burst.y + Math.sin(angle) * distance * scale, burst.age < .22 ? 3 : 1, 2);
    }
  }
}

function drawBolt(ctx, bolt) {
  if (bolt.kind === "plasma") {
    box(ctx, PLASMA.shade, bolt.x - 2, bolt.y + 3, 4, 9);
    box(ctx, PLASMA.shade, bolt.x - 4, bolt.y - 4, 8, 9);
    box(ctx, PLASMA.edge, bolt.x - 3, bolt.y - 5, 6, 10);
    box(ctx, PLASMA.edge, bolt.x - 5, bolt.y - 2, 10, 5);
    box(ctx, PLASMA.light, bolt.x - 2, bolt.y - 3, 4, 6);
    return;
  }
  box(ctx, bolt.core ? "#45daf1" : "#177cbd", bolt.x - 1, bolt.y - 6, 3, 11);
  box(ctx, bolt.core ? "#e0ffff" : "#6ddef4", bolt.x, bolt.y - 5, 1, 7);
}

function drawBeam(ctx, beam) {
  const { x, y, width, charge } = beam;
  if (charge < 1) {
    const size = 1 + charge * 4;
    ctx.globalAlpha = .55;
    box(ctx, BEAM.edge, x - size, y - 1, size * 2, 2);
    ctx.globalAlpha = 1;
    box(ctx, BEAM.light, x - 1, y - 1, 2, 2);
    return;
  }
  ctx.fillStyle = BEAM.shade;
  ctx.globalAlpha = .44;
  ctx.fillRect(x - width / 2 - 1, 0, width + 2, y + 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = BEAM.edge;
  ctx.fillRect(x - width / 2, 0, width, y);
  ctx.fillStyle = BEAM.light;
  ctx.fillRect(x - .75, 0, 1.5, y);
  box(ctx, BEAM.light, x - 2, y - 2, 4, 4);
}

export function createPainter(ctx) {
  const field = stars();
  const plates = [backdrop(0), backdrop(1), backdrop(2)];
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const tile = document.createElement("canvas");
  tile.width = tile.height = SHIP_TILE * RENDER_SCALE;
  const shipCtx = tile.getContext("2d");
  shipCtx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, tile.width / 2, tile.height / 2);
  let paintedBuild;
  let frame;

  return (run, reduced) => {
    const sector = run?.sector ?? 0;
    const time = run?.elapsed ?? 0;
    box(ctx, sector ? "#100e20" : "#090f20", 0, 0, WIDTH, HEIGHT);
    for (const star of field) {
      const y = (star.y + (reduced ? 0 : time * star.speed)) % HEIGHT;
      box(ctx, star.color, star.x, y, 1, star.speed === 36 ? 2 : 1);
    }
    ctx.drawImage(plates[sector], 0, 0, WIDTH, HEIGHT);
    if (run) {
      for (const bolt of run.bolts) drawBolt(ctx, bolt);
      for (const enemy of run.enemies) {
        const rows = enemy.kind === "scout" ? SCOUT : enemy.kind === "wing" ? WING : LANCER;
        sprite(ctx, rows, HOSTILE_COLORS[sector], enemy.x, enemy.y, 2, !reduced && enemy.hit > 0);
      }
      if (run.boss) commander(ctx, run.boss, sector, reduced);
      if (run.beam) drawBeam(ctx, run.beam);
      effects(ctx, run, reduced);
      if (run.pod) podSprite(ctx, run.pod, reduced ? 0 : time);
    }
    const p = run?.player ?? { x: WIDTH / 2, y: HEIGHT - 57, bank: 0, guard: 0, hull: 3 };
    if (p.hull) {
      const build = run?.build;
      if (!frame || build !== paintedBuild) {
        paintedBuild = build;
        frame = shipLayout(build?.id ?? "swift", build?.parts);
        shipCtx.clearRect(-SHIP_TILE / 2, -SHIP_TILE / 2, SHIP_TILE, SHIP_TILE);
        const pixels = frame.rails.concat(frame.shell, frame.base, ...frame.pieces.map(piece => piece.blocks));
        for (const [x, y, w, h, color] of pixels) {
          shipCtx.fillStyle = color;
          shipCtx.fillRect(x, y, w, h);
        }
      }
      const ship = SHIP_SPRITES[build?.id ?? "swift"];
      const flames = reduced ? 5 : 5 + Math.floor(time * 45) % 6;
      const shipX = Math.round((p.x + p.bank * 1.6) * RENDER_SCALE) / RENDER_SCALE;
      const shipY = Math.round(p.y * RENDER_SCALE) / RENDER_SCALE;
      const jetY = p.y + frame.jetY;
      mirrored(ctx, ship.colors.B, shipX, jetY, frame.jetX - 1, 3, flames + 2);
      mirrored(ctx, ship.jet, shipX, jetY, frame.jetX, 1, flames);
      ctx.drawImage(tile, shipX - SHIP_TILE / 2, shipY - SHIP_TILE / 2, SHIP_TILE, SHIP_TILE);
      if (p.guard > 0) {
        ctx.strokeStyle = "#66d6df";
        ctx.strokeRect(Math.round(p.x) - 22.5, Math.round(p.y) - 17.5, 45, 37);
      }
      for (let i = 0; i < (run?.escorts ?? 0); i++) {
        const x = p.x + (i - (run.escorts - 1) / 2) * 8;
        box(ctx, "#76eab0", x - 2, p.y - 22, 5, 3);
        box(ctx, "#dcfff4", x - 1, p.y - 23, 3, 1);
      }
      box(ctx, "#fff5c3", p.x - 1, p.y - 1, 3, 3);
    }
    for (const shot of run?.threats ?? []) {
      const x = Math.round(shot.x);
      const y = Math.round(shot.y);
      if (shot.kind === "rose") {
        box(ctx, "#f34b91", x - 3, y - 1, 7, 3);
        box(ctx, "#f34b91", x - 1, y - 3, 3, 7);
        box(ctx, "#ffd9e2", x - 1, y - 1, 3, 3);
      } else {
        box(ctx, "#ec793e", x - 2, y - 4, 5, 9);
        box(ctx, "#fff0b1", x - 1, y - 2, 3, 5);
      }
    }
  };
}
