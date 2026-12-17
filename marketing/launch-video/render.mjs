// Renders scene.html frame by frame with headless Chromium and encodes with ffmpeg.
// node render.mjs --layout wide|tall [--fps 60] [--out out/x.mp4] [--audio out/mix.wav] [--still 3.4 --png out/x.png] [--scale 0.5]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const layout = arg("layout", "wide");
const fps = Number(arg("fps", 60));
const scale = Number(arg("scale", 1));
const { seconds } = JSON.parse(readFileSync(resolve(here, "timeline.json"), "utf8"));
const size = { wide: [1920, 1080], tall: [1080, 1350] }[layout];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale });
await page.goto(pathToFileURL(resolve(here, "scene.html")).href + "?layout=" + layout);
await page.waitForFunction(() => window.ready === true);

const still = arg("still");
if (still !== undefined) {
  for (const s of still.split(",")) {
    await page.evaluate((t) => window.renderAt(t), Number(s));
    const png = arg("png", `out/still-${layout}`) + `-${s}.png`;
    await page.screenshot({ path: resolve(here, png) });
    console.log(png);
  }
  await browser.close();
  process.exit(0);
}

const out = resolve(here, arg("out", `out/signalflow-intro-${layout}.mp4`));
const audio = arg("audio");
const frames = Math.round(seconds * fps);
const ff = [
  "-hide_banner", "-loglevel", "error", "-n",
  "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
  ...(audio ? ["-i", resolve(here, audio)] : []),
  "-map", "0:v:0", ...(audio ? ["-map", "1:a:0", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2"] : []),
  "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
  "-vf", `scale=${size[0]}:${size[1]}:flags=lanczos:out_color_matrix=bt709,format=yuv420p`,
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
  "-r", String(fps), "-fps_mode", "cfr", "-movflags", "+faststart", out,
];
const enc = spawn("ffmpeg", ff, { stdio: ["pipe", "inherit", "inherit"] });
const t0 = Date.now();
// Frame i is rendered at i / fps and the last frame is round(seconds * fps) - 1.
for (let i = 0; i < frames; i++) {
  await page.evaluate((t) => window.renderAt(t), i / fps);
  const buf = await page.screenshot({ type: "png" });
  if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once("drain", r));
  if (i % 60 === 0) process.stdout.write(`${layout} ${i}/${frames}\n`);
}
enc.stdin.end();
const code = await new Promise((r) => enc.on("close", r));
await browser.close();
console.log(`${out} (${frames} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s, ffmpeg exit ${code})`);
process.exit(code);
