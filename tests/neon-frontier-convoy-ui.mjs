/* Run against an isolated Teramont instance, like tests/neon-frontier-ui.mjs. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { WIDTH, HEIGHT } from "../webapp/frontend/js/neon-frontier/flight.mjs";
import { convoyRoute } from "./neon-frontier-pilot.mjs";

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath && /^[a-z]:[\\/]/i.test(modulePath)
  ? pathToFileURL(modulePath).href : modulePath || "playwright-core");
const origin = new URL(process.argv[2] || "http://127.0.0.1:8081").origin;
const output = "output/neon-hangar";
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
try {
  const phone = { width: 375, height: 812 };
  const page = await browser.newPage({ viewport: phone, hasTouch: true });
  const errors = [];
  const snap = name => page.screenshot({ path: `${output}/convoy-${name}.png` });
  page.on("pageerror", error => errors.push(error.message));
  await page.route("https://telegram.org/**", route => route.fulfill({ body: "", contentType: "text/javascript" }));
  await page.goto(origin);
  const open = () => page.locator('#campaignCards [data-screen-link="neon-frontier"]').tap();
  const launch = page.locator('[data-depot="launch"]');
  await open();
  await launch.waitFor();
  await snap("menu");

  const { run, path } = convoyRoute();
  assert.equal(run.phase, "won");
  // Advance only the flight clock at 50 ms intervals. Playwright and screen
  // navigation retain their RAF. Deliver the planned input via pointer events.
  await page.evaluate(({ path, width, height }) => {
    const raf = window.requestAnimationFrame.bind(window);
    const now = performance.now();
    let time = now, tick, frame = 0, pointerId;
    window.requestAnimationFrame = cb => {
      if (cb.name !== "tick") return raf(cb);
      tick = cb;
      return 0;
    };
    performance.now = () => time;
    const field = document.querySelector(".neon-field canvas");
    field.addEventListener("pointerdown", event => { pointerId = event.pointerId; });
    window.testPilot = until => {
      const rect = field.getBoundingClientRect();
      while (frame < Math.min(path.length, until * 20)) {
        const { x, y } = path[frame++];
        field.dispatchEvent(new PointerEvent("pointermove", {
          pointerId, clientX: rect.left + x / width * rect.width, clientY: rect.top + y / height * rect.height,
          pointerType: "mouse", buttons: 1, bubbles: true,
        }));
        time = now + frame * 50 + .01;
        tick(time);
      }
    };
  }, { path, width: WIDTH, height: HEIGHT });

  await launch.tap();
  const sound = page.locator("[data-neon=sound]");
  await sound.tap();
  assert.equal(await sound.getAttribute("aria-pressed"), "true");
  const box = await page.locator(".neon-field canvas").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * .85);
  await page.mouse.down();
  for (const [t, name] of [[4.8, "signal"], [8.8, "pod"], [11.6, "boarded"], [82, "aurora"],
    [99.8, "gate"], [104, "shield"], [135, "won"]]) {
    await page.evaluate(t => window.testPilot(t), t);
    if (name === "signal") assert.match(await page.locator("[data-neon=signal]").textContent(), /капсулу/);
    if (name === "boarded") assert.equal(await page.locator("[data-neon=rescued]").textContent(), "Спасено 1/3");
    if (name === "gate") assert.equal(await page.locator("[data-neon=rescued]").textContent(), "Щиты: 3");
    if (name === "won") await page.locator("[data-neon=bounty]", { hasText: /Добыча за вылет/ }).waitFor();
    await snap(name);
    if (name === "gate" || name === "won") {
      await page.setViewportSize({ width: 1280, height: 800 });
      await snap(name + "-wide");
      await page.setViewportSize(phone);
    }
  }
  await page.mouse.up();
  assert.equal(await page.locator("#neonPanelTitle").textContent(), "Все дома");
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem("teramont.neon-frontier.hangar.v1")));
  assert.equal(profile.bestRescue, 3);
  assert.equal(profile.best, run.score);
  await page.reload();
  await open();
  await launch.waitFor();
  assert.match(await page.locator(".nf-hero-heading").innerText(), /ВСЕ ДОМА/);
  await snap("veteran");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await launch.press("Enter");
  await page.keyboard.press("p");
  await snap("pause-small");
  await page.setViewportSize({ width: 812, height: 375 });
  await snap("pause-landscape");
  assert.equal(await sound.getAttribute("aria-pressed"), "true");
  assert.deepEqual(errors, []);
  console.log({ rescued: profile.bestRescue, coins: profile.coins, best: profile.best });
} finally {
  await browser.close();
}
