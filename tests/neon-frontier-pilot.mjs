import { newFlight, stepFlight, WIDTH } from "../webapp/frontend/js/neon-frontier/flight.mjs";

// A fixed 20 Hz route for both the simulation and the actual browser controller.
// No upgrades, health changes, jumps to a sector or direct control of enemy AI.
export function convoyRoute() {
  const run = newFlight();
  const commanders = new Set();
  const path = [];
  while (path.length < 135 * 20 && run.phase !== "won" && run.phase !== "lost") {
    const final = run.sector === 2;
    const y = final ? 340 : 350;
    let x = WIDTH / 2 + Math.sin((final ? 2 : 1.5) * run.clock) * (final ? 45 : 70);
    if (run.pod && run.pod.y >= y - 80 && run.pod.y <= y + 16) x = run.pod.x;
    const target = { x, y };
    path.push(target);
    for (let i = 0; i < 3; i++) stepFlight(run, { target }, 1 / 60);
    if (run.boss) commanders.add(run.sector);
  }
  return { path, commanders, run };
}
