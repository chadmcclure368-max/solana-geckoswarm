/**
 * Automated Headless Chromium Visual QA, 4 HD Screenshots (3 Desktop 1440x900 + 1 Mobile 390x844)
 * & Full Interactive Walkthrough Video Recorder for GeckoSwarm.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.PREVIEW_URL || "http://127.0.0.1:4173/solana-geckoswarm/";
const SHOT_DIR = path.resolve("docs/screenshots");
const VID_DIR = path.resolve("tmp/demo_video");
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(VID_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: VID_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  console.log("[QA] Opening", URL);
  await page.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await page.waitForTimeout(5500);

  // Screenshot 1: 01. Autonomous 4-Agent Council live trace
  await page.screenshot({ path: path.join(SHOT_DIR, "01-agent-council.png"), fullPage: false });
  console.log("[QA] Captured 01-agent-council.png");

  // Click RAY to demonstrate a second autonomous council cycle on video
  await page.getByRole("button", { name: "RAY", exact: true }).click().catch(() => {});
  await page.waitForTimeout(4500);

  // Screenshot 2: 02. MCP Tool Sandbox (invoke live tool!)
  await page.getByRole("button", { name: /02\. MCP Tool Sandbox/i }).click();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: /Invoke MCP Tool/i }).click().catch(() => {});
  await page.waitForTimeout(4500);
  await page.screenshot({ path: path.join(SHOT_DIR, "02-mcp-sandbox.png"), fullPage: false });
  console.log("[QA] Captured 02-mcp-sandbox.png");

  // Screenshot 3: 03. Risk Constitution & Audit Ledger
  await page.getByRole("button", { name: /03\. Risk Constitution/i }).click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(SHOT_DIR, "03-risk-constitution.png"), fullPage: false });
  console.log("[QA] Captured 03-risk-constitution.png");

  const video = page.video();
  await context.close();
  if (video) {
    const rawPath = await video.path();
    const outPath = path.join(VID_DIR, "geckoswarm_demo.webm");
    fs.copyFileSync(rawPath, outPath);
    console.log(`[VIDEO] Saved ${outPath} (${fs.statSync(outPath).size} bytes)`);
  }

  // Mobile 390x844 QA
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await mobPage.waitForTimeout(4500);
  const overflowPx = await mobPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await mobPage.screenshot({ path: path.join(SHOT_DIR, "04-mobile-swarm.png"), fullPage: false });
  console.log(`[QA] Captured 04-mobile-swarm.png | mobile_overflow_px=${overflowPx}`);
  await mobCtx.close();

  await browser.close();
  console.log(`[QA] Console errors (${consoleErrors.length}):`, consoleErrors);
})();
