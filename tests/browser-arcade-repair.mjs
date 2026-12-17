/* Browser regression for the catalog and game controls. Serve the QA app first. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : "playwright-core");
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8081";
const output = process.env.QA_SCREENSHOTS || "output/arcade-repair";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
const errors = [];
await mkdir(output, { recursive: true });

async function scenario(width, height, hasTouch, check) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch, reducedMotion: "reduce" });
  try {
    await context.route("https://telegram.org/**", route => route.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    page.on("pageerror", error => errors.push(error.message));
    await check(page, context);
  } finally {
    await context.close();
  }
}

const snap = (page, name) => page.screenshot({ path: join(output, name + ".png") });
const pick = (page, attribute, value) => page.locator("[" + attribute + '="' + value + '"]');
const chessSquare = (page, square) => pick(page, "data-chess-square", square);

try {
  for (const [width, height] of [[375, 812], [768, 1024], [900, 1080], [1440, 900], [1920, 1080]]) {
    await scenario(width, height, width === 375, async page => {
      await page.goto(origin);
      const arcade = pick(page, "data-filter", "Аркада");
      const zone = page.locator(".category-gesture-zone");
      const panel = await zone.boundingBox(), filter = await arcade.boundingBox();
      assert(filter.x >= panel.x && filter.x + filter.width <= panel.x + panel.width, "Arcade filter is fully visible");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "No page overflow");
      await snap(page, "catalog-" + width);
      await arcade.press("Enter");
      assert.equal(await arcade.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator("#campaignCards > button:visible").count(), 4);
      await pick(page, "data-filter", "Все").click();

      if (width === 768) return;
      if (width === 1920 || width === 900) {
        await pick(page, "data-screen-link", "neon-frontier").first().click();
        await pick(page, "data-depot", "launch").click();
        const field = await page.locator(".neon-field").boundingBox();
        const hud = await page.locator(".neon-header").boundingBox();
        assert(field.width > 512 && field.y >= 0 && field.y + field.height <= height, "Larger flight field still fits vertically");
        assert(hud.x >= 0 && field.x + field.width <= width, "Console and flight field fit horizontally");
        assert(Math.abs(field.width / field.height - 256 / 432) < .002, "Field keeps its aspect ratio");
        await snap(page, "neon-flight-" + width);
        await page.keyboard.press("Escape");
        await page.locator('#neonFrontierMount[data-state="paused"] .neon-panel').waitFor();
        await snap(page, "neon-paused-" + width);
        return;
      }
      await page.locator('#campaignCards [data-chess-action="setup"]').click();
      await page.locator('input[name="chessSide"][value="w"]').check();
      await page.locator('#chessSetupForm button[type="submit"]').click();
      await page.getByText("Твой ход", { exact: true }).waitFor();
      const pawn = chessSquare(page, "e2"), destination = chessSquare(page, "e4");
      if (width === 375) await pawn.tap();
      else await pawn.click();
      assert.equal(await pawn.getAttribute("aria-pressed"), "true");
      assert.match(await destination.getAttribute("class"), /legal-target/);
      await snap(page, "chess-" + width);
      if (width === 375) await destination.tap();
      else {
        await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowUp");
        assert.equal(await destination.evaluate(element => element === document.activeElement), true);
        await page.keyboard.press("Enter");
      }
      await page.waitForFunction(() => saved.chess.moves.length === 2);
      assert.equal(await page.evaluate(() => saved.chess.moves[0]), "e2e4");
      await pick(page, "data-chess-action", "undo").click();
      assert.equal(await page.evaluate(() => saved.chess.moves.length), 0);
    });
  }

  for (const embedded of [false, true]) {
    const name = embedded ? "catalog" : "direct";
    await scenario(375, 812, true, async (page, context) => {
      await context.route("**/levels/level1.json", async route => {
        const response = await route.fetch();
        const data = await response.json();
        await route.fulfill({ json: { ...data, timeLimit: 2 } });
      });
      if (embedded) {
        await page.goto(origin);
        await pick(page, "data-pixel-hop-action", "open").click();
        await page.frameLocator("#pixelHopFrame").locator("#classic").tap();
      } else {
        await page.goto(origin + "/static/games/pixel-hop-twins/classic.html");
      }
      const game = embedded ? page.frameLocator("#pixelHopFrame") : page;
      const right = game.getByRole("button", { name: "Двигаться вправо" });
      await right.waitFor();
      await snap(page, "classic-" + name + "-playing");
      const box = await right.boundingBox();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 12, y: box.y + 12 }] });
      assert.match(await right.getAttribute("class"), /is-held/);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      assert.doesNotMatch(await right.getAttribute("class"), /is-held/);
      const replay = game.getByRole("button", { name: "Играть снова" });
      await replay.waitFor({ timeout: 24000 });
      await snap(page, "classic-" + name + "-restart");
      await replay.tap();
      await right.waitFor();
      assert.equal(await replay.isVisible(), false);
      if (!embedded) {
        await page.keyboard.press("p");
        await game.getByRole("button", { name: "Продолжить" }).press("Space");
        await right.waitFor();
      }
    });
  }

  await scenario(812, 375, true, async (page, context) => {
    await page.goto(origin);
    const action = value => pick(page, "data-sp-action", value);
    await action("open").tap();
    await action("start").tap();
    const hint = page.getByRole("button", { name: "Подойди к объекту" });
    await hint.waitFor();
    assert.equal(await hint.evaluate(element => getComputedStyle(element).opacity), "1");
    await snap(page, "specimen-812-interaction");
    await action("pause").tap();
    const exit = action("title");
    const box = await exit.boundingBox(), panel = await page.locator(".sp-panel").boundingBox();
    assert(box.y >= panel.y && box.y + box.height <= panel.y + panel.height && box.y + box.height <= 375);
    await snap(page, "specimen-812-paused");
    await action("help").tap();
    const body = page.locator(".sp-window-body");
    const scroll = await body.boundingBox();
    const cdp = await context.newCDPSession(page);
    const x = scroll.x + scroll.width / 2;
    const y = scroll.y + scroll.height - 20;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let distance = 15; distance <= 105; distance += 15) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - distance }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => document.querySelector(".sp-window-body").scrollTop > 20);
    await action("help-back").first().press("Enter");
    await action("continue").tap();
    await action("pause").tap();
    await exit.tap();
    await action("resume").waitFor();
  });

  for (const [width, height] of [[375, 812], [1440, 900]]) {
    await scenario(width, height, width === 375, async page => {
      await page.goto(origin);
      const action = (value, scope = page) => scope.locator('[data-lumen-action="' + value + '"]');
      await page.locator('#campaignCards [data-lumen-action="open"]').click();
      await page.locator('[data-lumen-action="menu"][data-lumen-value="play"]').click();
      await page.getByText("Пройди Биосад", { exact: true }).waitFor();
      assert.equal(await page.locator('.lumen-world-list button:disabled').first().evaluate(element => getComputedStyle(element).opacity), "1");
      await snap(page, "lumen-worlds-" + width);
      await action("start").click();
      await page.getByRole("heading", { name: "Пять пустых крюков" }).waitFor();
      await pick(page, "data-story-action", "skip").click();
      const arena = page.locator('[data-screen="lumen-game"].active #lumenCanvas');
      await arena.waitFor();
      await page.waitForFunction(() => document.querySelector("#lumenTimer").textContent === "00:02");
      await action("pause").click();
      await action("exit").click();
      const before = await page.evaluate(() => saved.lumen.run);
      await page.reload();
      await page.locator('#campaignCards [data-lumen-action="open"]').click();
      const replayed = [];
      await page.exposeFunction("recordIntroReplay", () => replayed.push(true));
      await page.evaluate(() => {
        new MutationObserver(() => {
          if (document.querySelector("#lumenStoryTitle")?.textContent === "Пять пустых крюков") window.recordIntroReplay();
        }).observe(document.body, { childList: true, subtree: true });
      });
      await action("resume").click();
      await arena.waitFor();
      assert.equal(replayed.length, 0, "Intro appears only on a fresh expedition");
      const restored = await page.evaluate(() => saved.lumen.run);
      assert.equal(restored.runId, before.runId);
      assert.equal(restored.player.hp, before.player.hp);
      assert.equal(restored.time, before.time);
      await action("continue").click();
      const time = await page.locator("#lumenTimer").textContent();
      await page.waitForFunction(old => document.querySelector("#lumenTimer").textContent !== old, time);
      assert.match(await page.locator("#lumenWeapons").innerText(), /Оружие\s+1\/4/);
      assert.match(await page.locator("#lumenArtifacts").innerText(), /Артефакты 0\/5/);
      await snap(page, "lumen-resumed-" + width);
    });
  }

  assert.deepEqual(errors, [], "No page errors");
  console.log("Arcade regressions passed on 375, 768, 812 (landscape), 900, 1440 and 1920 CSS px.");
} finally {
  await browser.close();
}
