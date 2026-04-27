#!/usr/bin/env node
/**
 * Extract frames from a video and classify each as "talking-head" or "screen-share"
 * using Gemini vision. Outputs a timeline map.
 *
 * Usage: node classify-frames.js <video.mp4> [output.json] [interval_seconds]
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

async function classifyFrame(imagePath) {
  const imageData = fs.readFileSync(imagePath).toString("base64");

  const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Classify this video frame. Reply with ONLY one word:
- "talking-head" if a person is facing the camera as the main subject (full frame face, vlog style)
- "screen-share" if it shows a computer screen, code editor, terminal, browser, or any screen recording
- "mixed" if both a screen recording AND a person's face are visible (like picture-in-picture)

Reply with exactly one word: talking-head, screen-share, or mixed`,
            },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: imageData,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) return "unknown";

  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts?.[0]?.text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z-]/g, "");

  if (text.includes("talking-head") || text.includes("talkinghead"))
    return "talking-head";
  if (text.includes("screen-share") || text.includes("screenshare"))
    return "screen-share";
  if (text.includes("mixed")) return "mixed";
  return "screen-share"; // default to screen-share if unclear
}

async function main() {
  const [, , videoPath, outputPath, intervalArg] = process.argv;

  if (!videoPath) {
    console.error(
      "Usage: node classify-frames.js <video.mp4> [output.json] [interval_seconds]"
    );
    process.exit(1);
  }

  if (!GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY not set");
    process.exit(1);
  }

  const interval = parseInt(intervalArg) || 5;
  const outPath =
    outputPath || videoPath.replace(/\.[^.]+$/, "-frames.json");

  // Get video duration
  const esc = (s) => "'" + s.replace(/'/g, "'\\''") + "'";
  const probeOutput = execSync(
    `ffprobe -v quiet -print_format json -show_format ${esc(videoPath)}`
  ).toString();
  const duration = parseFloat(JSON.parse(probeOutput).format.duration);
  const frameCount = Math.floor(duration / interval);

  console.log(
    `Analyzing ${frameCount} frames (every ${interval}s from ${duration.toFixed(0)}s video)`
  );

  // Create temp directory for frames
  // Use output dir for temp frames (avoids conflicts when running in parallel)
  const tmpDir = path.join(path.dirname(outPath), `.tmp-frames-${Date.now()}`);
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  // Extract frames with FFmpeg
  console.log("Extracting frames...");
  execSync(
    `ffmpeg -y -i ${esc(videoPath)} -vf "fps=1/${interval},scale=640:-1" ${esc(tmpDir + "/frame-%04d.jpg")} 2>/dev/null`
  );

  const frameFiles = fs
    .readdirSync(tmpDir)
    .filter((f) => f.endsWith(".jpg"))
    .sort();

  console.log(`Classifying ${frameFiles.length} frames with Gemini...`);

  const timeline = [];

  for (let i = 0; i < frameFiles.length; i++) {
    const framePath = path.join(tmpDir, frameFiles[i]);
    const timeSec = i * interval;
    const classification = await classifyFrame(framePath);

    const minutes = Math.floor(timeSec / 60);
    const seconds = timeSec % 60;
    console.log(
      `  [${minutes}:${String(seconds).padStart(2, "0")}] ${classification}`
    );

    timeline.push({
      time: timeSec,
      timestamp: `${minutes}:${String(seconds).padStart(2, "0")}`,
      type: classification,
    });
  }

  // Clean up temp frames
  for (const f of frameFiles) {
    fs.unlinkSync(path.join(tmpDir, f));
  }
  fs.rmdirSync(tmpDir);

  // Merge consecutive same-type segments
  const segments = [];
  let current = null;

  for (const frame of timeline) {
    if (!current || current.type !== frame.type) {
      if (current) {
        current.endSec = frame.time;
        segments.push(current);
      }
      current = {
        type: frame.type,
        startSec: frame.time,
        endSec: frame.time + interval,
        startTimestamp: frame.timestamp,
      };
    } else {
      current.endSec = frame.time + interval;
    }
  }
  if (current) {
    current.endSec = duration;
    segments.push(current);
  }

  const result = {
    videoDuration: duration,
    interval,
    frameCount: frameFiles.length,
    timeline,
    segments,
    summary: {
      talkingHead: segments
        .filter((s) => s.type === "talking-head")
        .reduce((sum, s) => sum + (s.endSec - s.startSec), 0),
      screenShare: segments
        .filter((s) => s.type === "screen-share" || s.type === "mixed")
        .reduce((sum, s) => sum + (s.endSec - s.startSec), 0),
    },
  };

  fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
  console.log(`\nSaved: ${outPath}`);
  console.log(
    `Talking-head: ${result.summary.talkingHead.toFixed(0)}s | Screen-share: ${result.summary.screenShare.toFixed(0)}s`
  );
  console.log(`Segments: ${segments.length}`);
  segments.forEach((s) => {
    const dur = s.endSec - s.startSec;
    console.log(
      `  ${s.startTimestamp} - ${Math.floor(s.endSec / 60)}:${String(Math.floor(s.endSec % 60)).padStart(2, "0")} (${dur.toFixed(0)}s) [${s.type}]`
    );
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
