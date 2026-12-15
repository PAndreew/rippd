import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.setDefaultTimeout(5000);
await p.addInitScript(() => {
  window.paints = 0;
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (this.canvas.id === "scene" && args[0].width === 3160) window.paints++;
    return draw.apply(this, args);
  };
});
const url = new URL("./dist/index.html", import.meta.url).href;
await p.goto(url);
const shot = async (n) => {
  await p.waitForTimeout(140);
  await p.screenshot({ path: `/tmp/poth-${n}.jpg`, quality: 91 });
};
async function measure(n) {
  await p.evaluate(() => {
    window.paints = 0;
    window.startAt = performance.now();
  });
  await p.waitForTimeout(3500);
  console.log(
    n,
    await p.evaluate(
      (n) => [
        ((window.paints / n) * 1000) / (performance.now() - window.startAt),
        scene.width,
        scene.height,
      ],
      n,
    ),
  );
}
await p.waitForFunction(() => document.querySelector("#chosen b"));
await shot("menu");
await p.click("#garage");
await shot("garage");
await p.click("#fleet button:nth-child(3)");
await p.click("text=Done");
assert.match(await p.locator("#chosen").innerText(), /TALUS/i);
await shot("pickup");
await p.click("#next");
await p.click("#start");
await p.keyboard.down("ArrowUp");
await measure(1);
await p.waitForTimeout(1310);
await shot("race");
await p.waitForTimeout(6350);
await shot("turn");
await p.keyboard.up("ArrowUp");
await p.keyboard.press("Escape");
await p.click("text=Main menu");
await p.click("text=3 players");
await p.click("text=Red Basin");
await p.click("#start");
for (let k of ["ArrowUp", "w", "i"]) await p.keyboard.down(k);
await measure(3);
await shot("multi");
await measure(3);
assert.ok(
  (await p.locator(".speed").allTextContents()).every((x) => parseInt(x) > 0),
);
// Accelerate the simulation clock to verify full runs and persistence.
await p.addInitScript(() => {
  window.requestAnimationFrame = (cb) => {
    window.tick = cb;
    return 1;
  };
});
await p.reload();
await p.waitForFunction(() => window.tick !== undefined, null, {
  polling: 100,
});
async function run(n) {
  await p.evaluate((n) => {
    document.querySelectorAll("#modes button")[n - 1].click();
    document.querySelector("#start").click();
    for (let code of ["ArrowUp", "KeyW", "KeyI"])
      window.dispatchEvent(new KeyboardEvent("keydown", { code }));
    let now = performance.now();
    for (let j = 0; j < 1600 && !document.querySelector("dialog").open; j++)
      window.tick((now += 250));
  }, n);
  assert.equal(await p.locator("dialog").isVisible(), true);
  console.log(await p.locator("dialog").innerText());
  await p
    .locator("dialog button")
    .last()
    .evaluate((b) => b.click());
}
await run(1);
assert.ok(
  await p.evaluate(
    () => JSON.parse(localStorage.getItem("ph2:0")).frames.length > 500,
  ),
);
await p.reload();
await p.waitForFunction(() => !!window.tick, null, { polling: 100 });
assert.match(await p.locator("#hint").textContent(), /translucent/);
await run(1);
await run(2);
await run(3);
await b.close();
assert.deepEqual(errors, []);
