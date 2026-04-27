#!/usr/bin/env node
/**
 * Full short-form video pipeline.
 * Input: raw video file path + number of clips
 * Output: rendered vertical MP4s in out/
 *
 * Usage: node create-shorts.js <video.mp4> [clip_count]
 *
 * Pipeline:
 * 1. Extract audio
 * 2. Transcribe (Deepgram)
 * 3. Classify frames (Gemini)
 * 4. Select best clips (Claude)
 * 5. Extract each clip (FFmpeg, no crop)
 * 6. Transcribe each clip
 * 7. Render each clip (Remotion)
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const PROJECT_DIR = path.resolve(__dirname, "..");
const SCRIPTS_DIR = __dirname;

function esc(s) {
  // Escape for shell: wrap in single quotes, escape existing single quotes
  return "'" + s.replace(/'/g, "'\\''") + "'";
}

function run(cmd, opts = {}) {
  const result = execSync(cmd, {
    cwd: PROJECT_DIR,
    stdio: opts.silent ? "pipe" : "inherit",
    timeout: opts.timeout || 600000,
    env: { ...process.env, ...loadEnv() },
  });
  return result ? result.toString() : "";
}

function loadEnv() {
  const envPath = path.join(PROJECT_DIR, ".env");
  if (!fs.existsSync(envPath)) return {};
  const env = {};
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [key, ...rest] = trimmed.split("=");
    env[key.trim()] = rest.join("=").trim();
  }
  return env;
}

function log(step, msg) {
  console.log(`\n[${"=".repeat(40)}]`);
  console.log(`[STEP ${step}] ${msg}`);
  console.log(`[${"=".repeat(40)}]\n`);
}

async function main() {
  const [, , videoPath, clipCountArg] = process.argv;
  const clipCount = parseInt(clipCountArg) || 3;

  if (!videoPath) {
    console.error("Usage: node create-shorts.js <video.mp4> [clip_count]");
    console.error("Example: node create-shorts.js ~/Videos/my-video.mp4 3");
    process.exit(1);
  }

  const absVideoPath = path.resolve(videoPath);
  if (!fs.existsSync(absVideoPath)) {
    console.error(`File not found: ${absVideoPath}`);
    process.exit(1);
  }

  const videoName = path.basename(absVideoPath, path.extname(absVideoPath));
  const slug = videoName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 30);
  const workDir = path.join(PROJECT_DIR, "public", `work-${slug}`);
  const outDir = path.join(PROJECT_DIR, "out");
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  // Get video duration
  const probeJson = run(`ffprobe -v quiet -print_format json -show_format ${esc(absVideoPath)}`, { silent: true });
  const duration = parseFloat(JSON.parse(probeJson).format.duration);

  console.log(`\nVideo: ${absVideoPath}`);
  console.log(`Duration: ${(duration / 60).toFixed(1)} min`);
  console.log(`Clips to generate: ${clipCount}`);
  console.log(`Output: ${outDir}/\n`);

  // Step 1: Extract audio
  log(1, "Extracting audio...");
  const audioPath = path.join(workDir, "pipeline-audio.m4a");
  // Use lower bitrate for long videos to keep file small for Deepgram upload
  const audioBitrate = duration > 1800 ? "64k" : "128k";
  run(`ffmpeg -y -i ${esc(absVideoPath)} -vn -c:a aac -b:a ${audioBitrate} -ac 1 ${esc(audioPath)} 2>/dev/null`);

  // Step 2: Transcribe full video
  log(2, "Transcribing full video (Deepgram)...");
  const transcriptPath = path.join(workDir, "pipeline-transcript.json");
  run(`node ${esc(SCRIPTS_DIR + "/transcribe.js")} ${esc(audioPath)} ${esc(transcriptPath)}`);

  // Step 3: Classify frames
  log(3, "Classifying frames (Gemini)...");
  const framesPath = path.join(workDir, "pipeline-frames.json");
  // Use 30s interval for videos over 30 min, 15s otherwise
  const frameInterval = duration > 1800 ? 30 : 15;
  run(`node ${esc(SCRIPTS_DIR + "/classify-frames.js")} ${esc(absVideoPath)} ${esc(framesPath)} ${frameInterval}`, { timeout: 1800000 });

  // Step 4: Select best clips
  log(4, `Selecting ${clipCount} best clips (Claude)...`);
  const clipsPath = path.join(workDir, "pipeline-clips.json");
  run(`node ${esc(SCRIPTS_DIR + "/select-clips.js")} ${esc(transcriptPath)} ${esc(framesPath)} ${esc(clipsPath)} ${clipCount}`);

  const clipsData = JSON.parse(fs.readFileSync(clipsPath, "utf-8"));
  const clips = clipsData.clips.filter(
    (c) => c.endSec - c.startSec >= 15 && c.endSec - c.startSec <= 90
  );

  if (clips.length === 0) {
    console.error("No valid clips selected (all had bad timestamps).");
    process.exit(1);
  }

  console.log(`\nValid clips: ${clips.length}`);
  clips.forEach((c, i) => {
    const dur = c.endSec - c.startSec;
    console.log(`  ${i + 1}. "${c.title}" (${dur.toFixed(0)}s) [${c.visualType}]`);
  });

  // Step 5-7: For each clip: extract, transcribe, render
  const results = [];

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const dur = Math.round(clip.endSec - clip.startSec);
    const startHour = Math.floor(clip.startSec / 3600);
    const startMin = Math.floor((clip.startSec % 3600) / 60);
    const startSec = Math.floor(clip.startSec % 60);
    const startTime = `${startHour}:${String(startMin).padStart(2, "0")}:${String(startSec).padStart(2, "0")}`;
    const slug = clip.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40);

    log(`5.${i + 1}`, `Extracting clip: "${clip.title}" (${startTime} for ${dur}s)`);
    const clipVideoPath = path.join(workDir, `clip-${i}.mp4`);
    run(`bash ${esc(SCRIPTS_DIR + "/extract-clip.sh")} ${esc(absVideoPath)} ${startTime} ${dur} ${esc(clipVideoPath)} none`);

    log(`6.${i + 1}`, `Transcribing clip ${i + 1}...`);
    const clipAudioPath = path.join(workDir, `clip-${i}-audio.m4a`);
    const clipTranscriptPath = path.join(workDir, `clip-${i}-transcript.json`);
    run(`ffmpeg -y -i ${esc(clipVideoPath)} -vn -c:a aac -b:a 128k ${esc(clipAudioPath)} 2>/dev/null`);
    run(`node ${esc(SCRIPTS_DIR + "/transcribe.js")} ${esc(clipAudioPath)} ${esc(clipTranscriptPath)}`);

    // Create render config - sourceFile must be relative to public/ for staticFile()
    const configPath = path.join(workDir, `clip-${i}-config.json`);
    const sourceFileRelative = path.relative(path.join(PROJECT_DIR, "public"), clipVideoPath);
    const config = {
      sourceFile: sourceFileRelative,
      title: clip.title,
      transcriptFile: clipTranscriptPath,
      segments: [
        {
          id: "full",
          type: "speaker",
          visualType: clip.visualType || "mixed",
          startSec: 0,
          durationSec: dur,
          sourceStartSec: 0,
        },
      ],
    };
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    log(`7.${i + 1}`, `Rendering clip ${i + 1}: "${clip.title}"`);
    const outputPath = path.join(outDir, `${slug}.mp4`);
    try {
      run(`node ${esc(SCRIPTS_DIR + "/render-short.js")} ${esc(configPath)} ${esc(outputPath)}`, { timeout: 600000 });
      results.push({ title: clip.title, path: outputPath, success: true });
    } catch (err) {
      console.error(`Render failed for "${clip.title}":`, err.message);
      results.push({ title: clip.title, path: outputPath, success: false });
    }
  }

  // Summary
  console.log(`\n${"=".repeat(50)}`);
  console.log("DONE! Results:");
  console.log("=".repeat(50));
  for (const r of results) {
    const icon = r.success ? "OK" : "FAILED";
    const size = r.success && fs.existsSync(r.path)
      ? `${(fs.statSync(r.path).size / 1024 / 1024).toFixed(1)}MB`
      : "-";
    console.log(`  [${icon}] "${r.title}" -> ${r.path} (${size})`);
  }
  console.log();
}

main().catch((err) => {
  console.error("Pipeline failed:", err);
  process.exit(1);
});
