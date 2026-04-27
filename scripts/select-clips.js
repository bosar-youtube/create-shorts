#!/usr/bin/env node
/**
 * Smart clip selector: uses transcript + frame classification to pick
 * the best short-form clips from a long-form video.
 *
 * Usage: node select-clips.js <transcript.json> <frames.json> [output.json] [clip_count]
 */

const Anthropic = require("@anthropic-ai/sdk");
const fs = require("fs");

async function main() {
  const [, , transcriptPath, framesPath, outputPath, clipCountArg] =
    process.argv;

  if (!transcriptPath || !framesPath) {
    console.error(
      "Usage: node select-clips.js <transcript.json> <frames.json> [output.json] [clip_count]"
    );
    process.exit(1);
  }

  const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"));
  const frames = JSON.parse(fs.readFileSync(framesPath, "utf-8"));
  const clipCount = parseInt(clipCountArg) || 3;
  const outPath = outputPath || "selected-clips.json";

  // Build transcript with timestamps
  const words = transcript.words || [];
  let transcriptText = "";
  let currentSentence = [];

  for (const w of words) {
    currentSentence.push(w);
    const text = w.punctuated_word || w.word || "";
    if (/[.!?]$/.test(text)) {
      const start = currentSentence[0].start;
      const end = currentSentence[currentSentence.length - 1].end;
      const sentenceText = currentSentence
        .map((ww) => ww.punctuated_word || ww.word)
        .join(" ");
      const min = Math.floor(start / 60);
      const sec = Math.floor(start % 60);
      transcriptText += `[${min}:${String(sec).padStart(2, "0")}] ${sentenceText}\n`;
      currentSentence = [];
    }
  }

  // Build frame type timeline
  const segmentInfo = frames.segments
    .map(
      (s) =>
        `${s.startTimestamp}-${Math.floor(s.endSec / 60)}:${String(Math.floor(s.endSec % 60)).padStart(2, "0")} [${s.type}] (${(s.endSec - s.startSec).toFixed(0)}s)`
    )
    .join("\n");

  console.log(`Transcript: ${words.length} words`);
  console.log(`Frame segments: ${frames.segments.length}`);
  console.log(`Selecting ${clipCount} clips...\n`);

  const anthropic = new Anthropic.default();

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4000,
    messages: [
      {
        role: "user",
        content: `You are selecting the best short-form video clips from a long-form YouTube video.

TRANSCRIPT (with timestamps):
${transcriptText}

VISUAL TIMELINE (what the camera shows at each point):
${segmentInfo}

Select exactly ${clipCount} clips. Each must be 30-60 seconds long.

RULES:
- Each clip must be a COMPLETE, VALUABLE thought (not an intro, not "in this video we will...")
- Must start and end on clean sentence boundaries
- Should teach something, share an insight, or have a "wow" moment
- PREFER "talking-head" segments (better for vertical video)
- "screen-share" segments are OK if the content is valuable, but note that the framing will be different
- SKIP: intro/outro, "subscribe" pitches, transitions between topics
- Sort by quality (best first)

For each clip, note the visual type so we can apply the right crop:
- "talking-head" = center crop to portrait (face framing)
- "screen-share" = letterbox (keep full width, add bars top/bottom)
- "mixed" = letterbox (to preserve screen content)

Return ONLY valid JSON, no markdown fences:
{
  "clips": [
    {
      "title": "Clip title (scroll-stopping, max 8 words)",
      "startSec": 65.0,
      "endSec": 105.0,
      "visualType": "talking-head",
      "hookPotential": 8,
      "whyItWorks": "One sentence explaining why this is clip-worthy",
      "textOverlays": ["Key phrase 1", "Key phrase 2"],
      "suggestedHook": "Rewritten opening line to stop the scroll"
    }
  ]
}`,
      },
    ],
  });

  const text =
    message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const cleaned = text.replace(/```json\n?|\n?```/g, "").trim();
    const result = JSON.parse(cleaned);

    fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
    console.log(`Saved: ${outPath}\n`);

    for (const clip of result.clips) {
      const dur = clip.endSec - clip.startSec;
      const startMin = Math.floor(clip.startSec / 60);
      const startSec = Math.floor(clip.startSec % 60);
      const endMin = Math.floor(clip.endSec / 60);
      const endSec = Math.floor(clip.endSec % 60);
      console.log(`[${clip.hookPotential}/10] "${clip.title}"`);
      console.log(
        `  ${startMin}:${String(startSec).padStart(2, "0")} - ${endMin}:${String(endSec).padStart(2, "0")} (${dur.toFixed(0)}s) [${clip.visualType}]`
      );
      console.log(`  ${clip.whyItWorks}`);
      console.log();
    }
  } catch (err) {
    console.error("Failed to parse response:", err.message);
    console.error("Raw:", text);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
