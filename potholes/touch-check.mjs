// Run with `node touch-check.mjs` after `npm run build` in potholes/.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(
    process.argv[2] || new URL("./dist/index.html", import.meta.url).href,
  );
  await page.waitForSelector("#chosen b", { state: "attached" });
  await page.tap("#start");
  const pad = page.locator("#touch");
  await pad.waitFor();
  const [left, , , gas] = await pad.locator("button").evaluateAll((bs) =>
    bs.map((b, id) => {
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: id + 1 };
    }),
  );
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const down = () => pad.locator(".pressed").allTextContents();
  await touch("touchStart", gas);
  await page.waitForTimeout(3600);
  assert.ok(parseInt(await page.innerText(".speed")) > 0);
  assert.equal(await page.evaluate(() => String(getSelection())), "");
  for (const name of ["contextmenu", "selectstart", "dragstart"])
    assert.equal(
      await pad
        .locator("button")
        .last()
        .evaluate(
          (el, n) =>
            el.dispatchEvent(new Event(n, { bubbles: true, cancelable: true })),
          name,
        ),
      false,
    );
  await touch("touchStart", gas, left);
  assert.equal((await down()).length, 2);
  await touch("touchEnd", left);
  assert.deepEqual(await down(), ["Gas"]);
  await touch("touchEnd");
  assert.deepEqual(await down(), []);
  await touch("touchStart", gas);
  await touch("touchCancel");
  assert.deepEqual(await down(), []);
  await touch("touchStart", gas);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await touch("touchEnd");
  await page.tap("text=Resume");
  assert.deepEqual(await down(), []);
  assert.deepEqual(errors, []);
  console.log(
    "Hold, multi-touch steering, release, cancellation and pause passed.",
  );
} finally {
  await browser.close();
}
