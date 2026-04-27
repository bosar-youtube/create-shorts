#!/usr/bin/env node
/**
 * Render a short-form video from a config JSON file.
 *
 * Usage: node render-short.js <config.json> [output.mp4]
 *
 * Config JSON format:
 * {
 *   "sourceFile": "clip.mp4",        // in public/ folder
 *   "title": "My Short",
 *   "segments": [
 *     {
 *       "id": "1",
 *       "type": "speaker",           // speaker | hook-text | broll
 *       "startSec": 0,               // start in the composition timeline
 *       "durationSec": 5,
 *       "sourceStartSec": 0,         // start in the source video
 *       "textOverlay": "Key point",  // optional text overlay
 *       "hookText": "Bold hook"      // only for hook-text type
 *     }
 *   ],
 *   "transcriptFile": "clip-transcript.json"  // from transcribe.js
 * }
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const [, , configPath, outputPath] = process.argv;

if (!configPath) {
  console.error("Usage: node render-short.js <config.json> [output.mp4]");
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
const fps = 30;

// Load transcript if available
let captionGroups = [];
if (config.transcriptFile) {
  const transcriptPath = path.resolve(path.dirname(configPath), config.transcriptFile);
  if (fs.existsSync(transcriptPath)) {
    const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"));
    captionGroups = (transcript.captionGroups || []).map((group) => ({
      words: group.words.map((w, i) => ({
        word: w.word || w.punctuated_word,
        start: w.start,
        end: w.end,
        highlight: i === Math.floor(group.words.length / 2), // highlight middle word
      })),
      startFrame: Math.round(group.start * fps),
      durationInFrames: Math.round((group.end - group.start) * fps),
    }));
  }
}

// Build segments
const segments = config.segments.map((seg) => ({
  id: seg.id || String(Math.random()),
  type: seg.type || "speaker",
  visualType: seg.visualType || "talking-head",
  startFrame: Math.round((seg.startSec || 0) * fps),
  durationInFrames: Math.round((seg.durationSec || 5) * fps),
  sourceFile: config.sourceFile,
  sourceStartSec: seg.sourceStartSec || 0,
  textOverlay: seg.textOverlay || undefined,
  hookText: seg.hookText || undefined,
}));

const totalFrames = segments.reduce(
  (max, seg) => Math.max(max, seg.startFrame + seg.durationInFrames),
  0
);

const remotionConfig = {
  width: 1080,
  height: 1920,
  fps,
  durationInFrames: totalFrames,
  sourceFile: config.sourceFile,
  title: config.title || "Short",
  segments,
  captions: captionGroups,
};

// Write props file for Remotion
const propsPath = path.resolve(__dirname, "../src/ShortForm/render-props.json");
fs.writeFileSync(propsPath, JSON.stringify({ config: remotionConfig }, null, 2));

const outFile = outputPath || `out/${config.title?.replace(/[^a-zA-Z0-9]/g, "-") || "short"}.mp4`;

console.log(`Rendering: ${config.title}`);
console.log(`Duration: ${(totalFrames / fps).toFixed(1)}s (${totalFrames} frames)`);
console.log(`Segments: ${segments.length}`);
console.log(`Captions: ${captionGroups.length} groups`);
console.log(`Output: ${outFile}`);

try {
  execSync(
    `npx remotion render src/index.ts ShortForm "${outFile}" ` +
    `--props="${propsPath}" ` +
    `--codec h264 ` +
    `--crf 18 ` +
    `--concurrency=4`,
    {
      cwd: path.resolve(__dirname, ".."),
      stdio: "inherit",
      timeout: 300000,
    }
  );
  console.log(`\nDone! Output: ${outFile}`);
} catch (err) {
  console.error("Render failed:", err.message);
  process.exit(1);
}
