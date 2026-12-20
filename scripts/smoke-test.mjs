#!/usr/bin/env node
/**
 * Optional browser smoke test for the static portfolio.
 *
 * Serves this folder with the security headers from vercel.json and drives
 * Chromium through the high-value interactions: self-hosted fonts and the CSP,
 * hero canvas + typing, reduced-motion static paint, mobile menu resize close,
 * resume modal focus + Escape, command palette, heatmap keyboard access,
 * short-landscape hero CTA and the screenshot viewer.
 *
 * Requires Playwright (or patchright) plus a Chromium build:
 *   npm install --no-save playwright
 *   npx playwright install chromium
 *   node scripts/smoke-test.mjs
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".ico": "image/x-icon",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8"
};

function securityHeaders() {
  const vercel = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"));
  const headers = {};
  for (const rule of vercel.headers ?? []) {
    for (const header of rule.headers ?? []) headers[header.key] = header.value;
  }
  return headers;
}
const HEADERS = securityHeaders();

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = resolve(ROOT, "." + pathname);
    if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { "Content-Type": MIME[".html"], ...HEADERS });
      res.end(readFileSync(join(ROOT, "404.html")));
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
      ...HEADERS
    });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(500);
    res.end("Server error");
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const BASE = `http://127.0.0.1:${server.address().port}/`;

async function loadChromium() {
  const attempts = [];
  for (const specifier of ["playwright", "playwright-core", "patchright"]) {
    try {
      const mod = await import(specifier);
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    } catch (err) {
      attempts.push(`${specifier}: ${err.code ?? err.message}`);
    }
  }
  /* Local convenience: reuse a CodeGPT/patchright install when present. */
  try {
    const home = process.env.CODEGPT_HOME || join(homedir(), ".codegpt");
    const root = JSON.parse(readFileSync(join(home, "runtime.json"), "utf8")).modulesRoot;
    if (root) {
      const req = createRequire(root.endsWith("/") || root.endsWith("\\") ? root : root + sep);
      const mod = req("patchright");
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    }
  } catch {}
  throw new Error(
    "Could not load Playwright or patchright.\n" +
    attempts.join("\n") +
    "\nInstall with: npm install --no-save playwright && npx playwright install chromium"
  );
}

function watch(page, label, issues) {
  page.on("console", (msg) => {
    if (msg.type() === "error") issues.push(`${label} console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => issues.push(`${label} pageerror: ${err.message}`));
  page.on("requestfailed", (req) => {
    const url = req.url();
    const errorText = req.failure()?.errorText ?? "unknown";
    /* Chromium aborts the PDF document request after handing it to its viewer. */
    if (errorText === "net::ERR_ABORTED" && /\/resume\.pdf(\?|$)/.test(url)) return;
    issues.push(`${label} request failed: ${url} (${errorText})`);
  });
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE) && !url.startsWith("file:") && !/^(data|blob|about):/.test(url)) {
      issues.push(`${label} third-party request: ${url}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400) issues.push(`${label} HTTP ${res.status()}: ${res.url()}`);
  });
}

async function waitForHero(page) {
  await page.waitForFunction(() => {
    const p = document.querySelector(".copy p");
    const cta = document.querySelector(".copy .cta");
    const chars = document.querySelectorAll(".copy h1 .ch");
    const typed = chars.length === 0 || [...chars].every((el) => el.classList.contains("on"));
    return typed && p && cta &&
      getComputedStyle(p).opacity === "1" &&
      getComputedStyle(cta).opacity === "1";
  }, null, { timeout: 10000 });
}

async function enterIntro(page) {
  const gate = page.locator("#introGate");
  if (await gate.isVisible()) {
    await page.locator("#introEnter").click();
    await page.waitForFunction(() => {
      const el = document.getElementById("introGate");
      return !document.documentElement.classList.contains("intro-pending") &&
        el && getComputedStyle(el).display === "none";
    });
  }
}

function canvasSignature(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById("dots");
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      if (data[i + 3] > 0) lit += 1;
      sum = (sum + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7) % 1000000007;
    }
    return { width: canvas.width, height: canvas.height, lit, sum };
  });
}

const issues = [];
let browser;
let failed = false;

try {
  const chromium = await loadChromium();
  browser = await chromium.launch({ args: ["--no-sandbox"] });

  /* ---------- intro cover: first open, keyboard entry, session skip, replay ---------- */
  const introCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ipage = await introCtx.newPage();
  watch(ipage, "intro", issues);
  await ipage.goto(BASE + "index.html", { waitUntil: "networkidle" });
  assert.equal(await ipage.locator("#introGate").isVisible(), true, "first homepage open should show the intro cover");
  assert.equal(await ipage.evaluate(() => document.getElementById("main").inert), true, "page should be inert behind the intro");
  await ipage.waitForFunction(() => document.activeElement && document.activeElement.id === "introEnter");
  assert.equal(await ipage.locator(".copy h1 .ch").count(), 0, "hero typing should wait for the intro");
  await ipage.keyboard.press("Control+k");
  assert.equal(await ipage.evaluate(() => document.getElementById("cmdk").open), false, "palette shortcut should be blocked by the intro");
  await ipage.keyboard.press("Tab");
  assert.equal(await ipage.evaluate(() => document.activeElement.id), "introEnter", "Tab should stay on the intro control");
  await ipage.keyboard.press("Escape");
  assert.equal(await ipage.locator("#introGate").isVisible(), true, "Escape should not skip the intro");
  await ipage.keyboard.press("Enter");
  await ipage.waitForFunction(() => document.getElementById("introGate").classList.contains("is-leaving"));
  const leaving = await ipage.evaluate(() => {
    const gate = document.getElementById("introGate");
    const before = getComputedStyle(gate, "::before");
    return {
      iris: document.documentElement.classList.contains("intro-iris"),
      animation: getComputedStyle(gate).animationName,
      mask: before.maskImage || before.webkitMaskImage,
      inert: document.getElementById("main").inert
    };
  });
  assert.equal(leaving.iris, true, "supported browsers should use the iris reveal");
  assert.ok(leaving.animation.includes("introIris"), "enter should start the iris animation");
  assert.ok(leaving.mask.includes("radial-gradient"), "iris should mask the veil with a radial reveal");
  assert.equal(leaving.inert, true, "page should stay inert while the iris opens");
  await ipage.waitForFunction(() => {
    const gate = document.getElementById("introGate");
    return !document.documentElement.classList.contains("intro-pending") &&
      gate && getComputedStyle(gate).display === "none";
  });
  assert.equal(await ipage.evaluate(() => document.getElementById("main").inert), false, "page should become interactive after entering");
  assert.equal(await ipage.evaluate(() => sessionStorage.getItem("introSeen")), "1", "entry should be remembered for the session");
  await ipage.waitForFunction(() => document.activeElement && document.activeElement.id === "main");
  await waitForHero(ipage);
  assert.equal(await ipage.locator(".foot-replay").count(), 1, "footer should expose the Replay intro control");

  await ipage.reload({ waitUntil: "networkidle" });
  assert.equal(await ipage.locator("#introGate").isVisible(), false, "same-session reload should skip the intro");
  await waitForHero(ipage);

  await ipage.goto(BASE + "index.html?intro=1", { waitUntil: "networkidle" });
  assert.equal(await ipage.locator("#introGate").isVisible(), true, "?intro=1 should force the intro");
  assert.equal(await ipage.evaluate(() => new URL(location.href).searchParams.has("intro")), false, "?intro=1 should be cleaned from the URL");
  await enterIntro(ipage);
  await introCtx.close();

  /* Hash deep links and no-JS visitors go straight to the site. */
  const bypassCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const bpage = await bypassCtx.newPage();
  await bpage.goto(BASE + "index.html#previews", { waitUntil: "networkidle" });
  assert.equal(await bpage.locator("#introGate").isVisible(), false, "hash deep links should skip the intro");
  assert.equal(await bpage.evaluate(() => document.getElementById("main").inert), false, "deep-linked page should not be inert");
  await bypassCtx.close();

  const nojsCtx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const npage = await nojsCtx.newPage();
  await npage.goto(BASE + "index.html", { waitUntil: "load" });
  assert.equal(await npage.locator("#introGate").isVisible(), false, "no-JS visitors should not be blocked by the intro");
  assert.equal(await npage.locator("#main").isVisible(), true, "no-JS visitors should see the page content");
  await nojsCtx.close();

  /* ---------- desktop: fonts, CSP, hero, modal, palette ---------- */
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await desktop.newPage();
  let fileSpriteRequested = false;
  page.on("request", (req) => {
    if (req.url().includes("hero-hands-data.js")) fileSpriteRequested = true;
  });
  watch(page, "home", issues);
  await page.goto(BASE + "index.html", { waitUntil: "networkidle" });
  await enterIntro(page);
  await waitForHero(page);
  assert.equal(fileSpriteRequested, false, "HTTP pages should use hero-hands.webp, not the file:// fallback");

  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      inter: document.fonts.check('500 16px "Inter"'),
      mono: document.fonts.check('400 12px "JetBrains Mono"'),
      families: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family)
    };
  });
  assert.ok(fonts.inter, "Inter should load from the self-hosted font file");
  assert.ok(fonts.mono, "JetBrains Mono should load from the self-hosted font file");

  const heroDots = await canvasSignature(page);
  assert.ok(heroDots.lit > 20, `hero canvas should have painted dots (lit=${heroDots.lit})`);

  const opener = page.locator("a[data-resume]:visible").first();
  await opener.click();
  await page.waitForFunction(() => document.getElementById("mback").classList.contains("open"));
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === "mclose");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("mback").classList.contains("open"));
  assert.ok(await opener.evaluate((el) => el === document.activeElement), "resume close should restore focus to opener");

  const trigger = page.locator(".cmdk-trigger");
  assert.equal(await trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(await trigger.getAttribute("aria-controls"), "cmdk");
  await trigger.click();
  await page.waitForFunction(() => document.getElementById("cmdk").open);
  await page.waitForFunction(() => document.activeElement && document.activeElement.id === "cmdkInput");
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => {
    const dialog = document.getElementById("cmdk");
    const button = document.querySelector(".cmdk-trigger");
    return !dialog.open && button.getAttribute("aria-expanded") === "false";
  });
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  assert.ok(await trigger.evaluate((el) => el === document.activeElement), "palette close should restore focus to trigger");

  const quick = page.locator(".cmdk-link:not(.foot-replay)");
  assert.equal(await quick.getAttribute("aria-haspopup"), "dialog");
  assert.equal(await quick.getAttribute("aria-controls"), "cmdk");
  await quick.click();
  await page.waitForFunction(() => document.getElementById("cmdk").open);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => {
    const dialog = document.getElementById("cmdk");
    const button = document.querySelector(".cmdk-link");
    return !dialog.open && button.getAttribute("aria-expanded") === "false";
  });
  assert.ok(await quick.evaluate((el) => el === document.activeElement), "quick-nav close should restore focus to footer button");

  await trigger.click();
  await page.waitForFunction(() => document.getElementById("cmdk").open);
  await page.keyboard.type("Open resume");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => {
    const modal = document.getElementById("mback");
    return modal.classList.contains("open") && !document.getElementById("cmdk").open;
  });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("mback").classList.contains("open"));
  assert.ok(await trigger.evaluate((el) => el === document.activeElement), "closing resume after palette command returns focus to trigger");

  /* ---------- mobile menu closes on resize + Escape ---------- */
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mpage = await mobile.newPage();
  watch(mpage, "mobile", issues);
  await mpage.goto(BASE + "index.html", { waitUntil: "networkidle" });
  await enterIntro(mpage);
  await mpage.click("#burger");
  assert.ok(await mpage.locator("#mmenu").evaluate((el) => el.classList.contains("open")));
  await mpage.setViewportSize({ width: 900, height: 800 });
  await mpage.waitForFunction(() => !document.getElementById("mmenu").classList.contains("open"));
  assert.equal(await mpage.getAttribute("#burger", "aria-expanded"), "false");
  await mpage.setViewportSize({ width: 390, height: 844 });
  await mpage.click("#burger");
  await mpage.locator("#mmenu a").first().focus();
  await mpage.keyboard.press("Escape");
  await mpage.waitForFunction(() => !document.getElementById("mmenu").classList.contains("open"));
  assert.ok(await mpage.evaluate(() => document.activeElement && document.activeElement.id === "burger"));

  /* ---------- reduced motion: static hero + theme repaint ---------- */
  const reduced = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce"
  });
  const rpage = await reduced.newPage();
  watch(rpage, "reduced-motion", issues);
  await rpage.goto(BASE + "index.html", { waitUntil: "networkidle" });
  assert.equal(await rpage.locator("#introGate").isVisible(), true, "reduced-motion visitors should still see the intro");
  assert.equal(await rpage.evaluate(() => document.documentElement.classList.contains("intro-iris")), false, "reduced motion should skip the iris animation");
  await enterIntro(rpage);
  await waitForHero(rpage);
  const before = await canvasSignature(rpage);
  assert.ok(before.lit > 20, "reduced-motion hero should still paint a static frame");
  await rpage.click("#themeBtn");
  await rpage.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await rpage.waitForFunction((previous) => {
    const canvas = document.getElementById("dots");
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      sum = (sum + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7) % 1000000007;
    }
    return sum !== previous;
  }, before.sum, { timeout: 3000 });

  /* ---------- file:// preview: data-URL sprite avoids canvas taint ---------- */
  const fileContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const filePage = await fileContext.newPage();
  filePage.on("pageerror", (err) => issues.push(`file-preview pageerror: ${err.message}`));
  await filePage.goto(pathToFileURL(join(ROOT, "index.html")).href, { waitUntil: "load" });
  await enterIntro(filePage);
  await waitForHero(filePage);
  await filePage.waitForFunction(() => {
    const canvas = document.getElementById("dots");
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 4 * 97) if (data[i] > 0) lit += 1;
    return lit > 20;
  }, null, { timeout: 5000 });
  const fileDots = await canvasSignature(filePage);
  assert.ok(fileDots.lit > 20, `file:// preview should paint the hand dots (lit=${fileDots.lit})`);

  /* ---------- about: heatmap keyboard navigation ---------- */
  const about = await desktop.newPage();
  watch(about, "about", issues);
  await about.goto(BASE + "about.html", { waitUntil: "networkidle" });
  await about.waitForFunction(() => {
    const card = document.querySelector("[data-gh]");
    return card && card.getAttribute("data-state") === "ready";
  }, null, { timeout: 8000 });
  const dayCount = await about.locator(".gh-day:not([data-future])").count();
  assert.ok(dayCount > 300, `heatmap should render the year of days (got ${dayCount})`);
  await about.locator(".gh-scroll").focus();
  await about.keyboard.press("ArrowLeft");
  const liveText = (await about.locator("[data-gh-live]").textContent())?.trim() ?? "";
  assert.match(liveText, /contributions? · /, `live region should describe focused day (got "${liveText}")`);
  assert.equal(await about.locator(".gh-day.is-active").count(), 1, "keyboard focus should highlight one day");
  await about.keyboard.press("Escape");
  assert.equal(await about.locator(".gh-day.is-active").count(), 0, "Escape should clear the active day");

  /* ---------- projects viewer + short landscape ---------- */
  const projects = await desktop.newPage();
  watch(projects, "projects", issues);
  await projects.goto(BASE + "projects.html", { waitUntil: "networkidle" });
  await projects.locator("details.res-row").first().locator("summary").click();
  const firstShot = projects.locator("details.res-row").first().locator(".shot a").first();
  await firstShot.click();
  await projects.waitForFunction(() => document.getElementById("shotViewer")?.open);
  await projects.waitForFunction(() => {
    const img = document.querySelector(".shot-viewer .sv-img");
    return img && img.complete && img.naturalWidth > 0;
  });
  const wideImage = await projects.locator(".shot-viewer .sv-img").boundingBox();
  assert.ok(wideImage && wideImage.width > 300 && wideImage.height > 150, "wide screenshot should render at usable size");
  await projects.keyboard.press("Escape");
  await projects.waitForFunction(() => !document.getElementById("shotViewer").open);
  assert.ok(await firstShot.evaluate((el) => el === document.activeElement), "viewer close should return focus to thumbnail");

  const landscape = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const lpage = await landscape.newPage();
  watch(lpage, "landscape", issues);
  await lpage.goto(BASE + "index.html", { waitUntil: "networkidle" });
  await enterIntro(lpage);
  await waitForHero(lpage);
  const ctaBox = await lpage.locator(".copy .cta").boundingBox();
  assert.ok(ctaBox && ctaBox.y >= 0 && ctaBox.y + ctaBox.height <= 390,
    `hero CTA should be fully visible at 844x390 (got ${JSON.stringify(ctaBox)})`);
  assert.ok(await lpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    "hero should not overflow horizontally at 844x390");

  await lpage.goto(BASE + "projects.html", { waitUntil: "networkidle" });
  const phoneRow = lpage.locator("details.res-row").nth(1);
  await phoneRow.locator("summary").click();
  const phoneShot = phoneRow.locator(".shot a").first();
  await phoneShot.click();
  await lpage.waitForFunction(() => document.getElementById("shotViewer")?.open);
  await lpage.waitForFunction(() => {
    const img = document.querySelector(".shot-viewer .sv-img");
    return img && img.complete && img.naturalWidth > 0;
  });
  const phoneBox = await lpage.locator(".shot-viewer .sv-img").boundingBox();
  assert.ok(phoneBox && phoneBox.height >= 150 && phoneBox.width >= 60,
    `phone screenshot should be usable in landscape (got ${JSON.stringify(phoneBox)})`);
  assert.ok(phoneBox.y >= 0 && phoneBox.y + phoneBox.height <= 390,
    `phone screenshot should fit in the viewport (got ${JSON.stringify(phoneBox)})`);
  await lpage.keyboard.press("Escape");
  await lpage.waitForFunction(() => !document.getElementById("shotViewer").open);

  const wideRow = lpage.locator("details.res-row").first();
  await wideRow.locator("summary").click();
  await wideRow.locator(".shot a").first().click();
  await lpage.waitForFunction(() => {
    const img = document.querySelector(".shot-viewer .sv-img");
    return document.getElementById("shotViewer")?.open && img && img.complete && img.naturalWidth > 0;
  });
  await lpage.waitForTimeout(400);
  const wideBox = await lpage.locator(".shot-viewer .sv-img").boundingBox();
  const stageBox = await lpage.locator(".shot-viewer .sv-stage").boundingBox();
  assert.ok(wideBox && stageBox &&
    wideBox.y >= stageBox.y && wideBox.y + wideBox.height <= stageBox.y + stageBox.height,
    `wide screenshot should stay inside the landscape stage (img=${JSON.stringify(wideBox)}, stage=${JSON.stringify(stageBox)})`);
  await lpage.keyboard.press("Escape");
  await lpage.waitForFunction(() => !document.getElementById("shotViewer").open);

  if (issues.length) throw new Error(`Browser reported problems:\n  - ${issues.join("\n  - ")}`);
  console.log("Browser smoke test passed: intro, fonts, CSP, hero, modal, palette, menu, heatmap, viewer, landscape.");
} catch (err) {
  failed = true;
  console.error(err?.stack || String(err));
} finally {
  if (browser) await browser.close();
  await new Promise((done) => server.close(done));
}
if (failed) process.exit(1);
