import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";

const app = spawn(process.execPath, ["playground/dist/policy-studio.js"], {
  env: { ...process.env, PORT: "0" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  const url = await Promise.race([
    once(app.stdout, "data").then(([chunk]) => String(chunk).trim()),
    once(app, "exit").then(() => {
      throw new Error("Studio exited before startup");
    }),
  ]);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByText("Live", { exact: true }).waitFor();
  const search = async () => (await page.request.get(new URL("/search", url).href)).status();
  const waitFor = async (selector, value) =>
    page.waitForFunction(
      ([selector, value]) => document.querySelector(selector)?.textContent === value,
      [selector, value],
    );
  for (const status of [200, 200, 200, 429]) assert.equal(await search(), status);
  await waitFor("#total", "4");
  await waitFor("#rejected", "1");
  assert.deepEqual(await page.locator(".check code").allTextContents(), ["workspace", "search"]);
  assert.deepEqual(await page.locator(".check .status").allTextContents(), ["Pass", "Deny"]);
  if (process.env.STUDIO_SCREENSHOT)
    await page.screenshot({ path: process.env.STUDIO_SCREENSHOT, fullPage: true });
  await page.getByRole("button", { name: "Move rule 2 up" }).click();
  await page.getByLabel("Included units").first().fill("8");
  assert.equal(await search(), 429);
  await waitFor("#total", "5");
  assert.equal(await page.getByLabel("Included units").first().inputValue(), "8");
  await page.getByRole("button", { name: "Compare policies" }).click();
  await page
    .getByText("Preview of 2 requests · Current allowed 1 · Draft allowed 2 · New denials 0")
    .waitFor();
  await page.getByText("Apply revision").click();
  await waitFor("#version", "Revision 2");
  assert.equal(await search(), 200);
  await waitFor("#total", "6");
  assert.deepEqual(await page.locator(".check code").allTextContents(), ["search", "workspace"]);
  await page.locator(".event").nth(1).click();
  await page.getByText("Follow latest").click();
  await page.getByText("+ Add rule").click();
  await page.getByLabel("Rule ID").last().fill("search");
  await page.getByRole("button", { name: "Compare policies" }).click();
  await page
    .getByText("Preview of 2 requests · Current allowed 1 · Draft allowed 2 · New denials 0")
    .waitFor();
  await page.getByText("Apply revision").click();
  await page.locator("#notice").filter({ hasText: "conflict" }).waitFor();
  await page.getByText("Discard changes").click();
  assert.equal(await page.locator(".rule").count(), 2);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
  );
  assert.deepEqual(errors, []);
  process.stdout.write(
    "Studio passed streaming, editing, admission, validation and mobile layout checks\n",
  );
} finally {
  await browser?.close();
  app.kill();
}
