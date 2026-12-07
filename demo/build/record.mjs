// Records the walkthrough video and the replay screenshots from the real page running locally.
// Needs: node, ffmpeg, the `playwright` node package with Chromium, and the narration from narrate.py (optional).
// Run from the repo root after `npm run build`:  node demo/build/record.mjs
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { setup, cardPage, finish, wait } from "./lib.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = process.cwd(), DEMO = path.join(ROOT, "demo"), SHOTS = path.join(DEMO, "shots"), TMP = "/tmp/abr-demo-record";
const { spec, STEP, AUDIO, audioMs, starts, ends, timing } = setup(DEMO);
const PORT = 8080, BASE = `http://127.0.0.1:${PORT}`, LABEL = "Agent Blast Radius demo";
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true }); mkdirSync(SHOTS, { recursive: true });

const server = spawn("node", ["scripts/serve.mjs"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await wait(200); }

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: TMP, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
// Everything the page asks for. The evidence card says only the page's own address appears here, so check it.
const requested = new Set();
page.on("request", (r) => { if (!r.url().startsWith("data:") && !r.url().startsWith("about:")) requested.add(new URL(r.url()).host); });
timing.start();

const shot = (id, clip) => page.screenshot({ path: path.join(SHOTS, `${id}.png`), ...(clip ? { clip } : {}) });
const scrollToText = async (text, block = "start") => {
  await page.locator(`text=${text}`).first().evaluate((el, b) => el.scrollIntoView({ block: b, behavior: "smooth" }), block);
  await wait(900);
};

timing.begin("intro"); await cardPage(page, STEP.intro, LABEL); await page.screenshot({ path: path.join(DEMO, "poster.png") }); await timing.end("intro", 4000);

timing.begin("load"); await page.goto(`${BASE}/#sample=1`); await page.waitForLoadState("load"); await wait(900);
await shot("load"); await timing.end("load", 4000);

timing.begin("trifecta"); await page.evaluate(() => window.scrollTo({ top: 250, behavior: "smooth" })); await wait(1000);
await shot("trifecta"); await timing.end("trifecta", 5000);

timing.begin("graph"); await scrollToText("What this agent can reach"); await shot("graph"); await timing.end("graph", 5000);

timing.begin("score"); await scrollToText("Where the score comes from"); await shot("score"); await timing.end("score", 5000);

timing.begin("cuts"); await scrollToText("Smallest cuts that break the trifecta"); await wait(1200);
await page.locator("text=Remove a way to send data out").first().click(); await wait(900);
await page.locator("text=BEFORE").first().evaluate((el) => el.scrollIntoView({ block: "start", behavior: "smooth" })); await wait(1000);
await shot("cuts"); await timing.end("cuts", 5000);
const afterText = await page.locator("body").innerText();
if (!/BEFORE\s*75/i.test(afterText) || !/AFTER\s*30/i.test(afterText)) throw new Error("the 75 to 30 claim does not match the page");

timing.begin("chain");
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })); await wait(900);
await page.selectOption("#sample", { label: "Support triage and refunds, a two-agent chain (sample)" }); await wait(1200);
const chainText = await page.locator("body").innerText();
if (!/RISK SCORE\s*72/i.test(chainText)) throw new Error("the 72 claim does not match the page");
await shot("chain"); await timing.end("chain", 5000);

timing.begin("evidence"); await cardPage(page, STEP.evidence, LABEL); await timing.end("evidence", 5000);
timing.begin("limits"); await cardPage(page, STEP.limits, LABEL); await timing.end("limits", 3500);
const total = timing.now() + 600; await wait(600);

const outside = [...requested].filter((h) => h !== `127.0.0.1:${PORT}`);
await ctx.close(); await browser.close(); server.kill();
console.log("hosts the page asked for:", [...requested].join(", "));
if (outside.length) throw new Error("the page asked for another host: " + outside.join(", ") + " (the evidence card would be wrong)");
const used = finish({ TMP, DEMO, spec, AUDIO, audioMs, starts, ends, total });
console.log(`done: ${(total / 1000).toFixed(1)}s, narration files used: ${used}`);
