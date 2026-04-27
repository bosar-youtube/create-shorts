#!/usr/bin/env node
/**
 * Transcribe a video/audio file using Deepgram API.
 * Returns word-level timestamps for caption generation.
 *
 * Usage: node transcribe.js <input.mp4> [output.json]
 */

const fs = require("fs");
const path = require("path");

const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;

async function transcribe(inputPath, outputPath) {
  if (!DEEPGRAM_API_KEY) {
    console.error("DEEPGRAM_API_KEY not set");
    process.exit(1);
  }

  console.log(`Transcribing: ${inputPath}`);

  const audioBuffer = fs.readFileSync(inputPath);

  const res = await fetch(
    "https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&punctuate=true&utterances=true&words=true",
    {
      method: "POST",
      headers: {
        Authorization: `Token ${DEEPGRAM_API_KEY}`,
        "Content-Type": "audio/mp4",
      },
      body: audioBuffer,
    }
  );

  if (!res.ok) {
    const err = await res.text();
    console.error(`Deepgram error ${res.status}: ${err}`);
    process.exit(1);
  }

  const data = await res.json();
  const words = data.results?.channels?.[0]?.alternatives?.[0]?.words || [];

  // Group words into caption groups (3-5 words per group)
  const groups = [];
  let currentGroup = [];

  for (const word of words) {
    currentGroup.push({
      word: word.punctuated_word || word.word,
      start: word.start,
      end: word.end,
      confidence: word.confidence,
    });

    // Split on punctuation or every 4-5 words
    const lastWord = currentGroup[currentGroup.length - 1].word;
    const hasPunctuation = /[.!?,;:]$/.test(lastWord);

    if (currentGroup.length >= 5 || (currentGroup.length >= 3 && hasPunctuation)) {
      groups.push({
        words: currentGroup,
        start: currentGroup[0].start,
        end: currentGroup[currentGroup.length - 1].end,
      });
      currentGroup = [];
    }
  }

  if (currentGroup.length > 0) {
    groups.push({
      words: currentGroup,
      start: currentGroup[0].start,
      end: currentGroup[currentGroup.length - 1].end,
    });
  }

  const result = {
    transcript: words.map((w) => w.punctuated_word || w.word).join(" "),
    wordCount: words.length,
    duration: words.length > 0 ? words[words.length - 1].end : 0,
    words,
    captionGroups: groups,
  };

  const outPath = outputPath || inputPath.replace(/\.[^.]+$/, "-transcript.json");
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
  console.log(`Transcript saved: ${outPath}`);
  console.log(`Words: ${result.wordCount} | Duration: ${result.duration.toFixed(1)}s | Groups: ${groups.length}`);

  return result;
}

const [, , input, output] = process.argv;
if (!input) {
  console.error("Usage: node transcribe.js <input.mp4> [output.json]");
  process.exit(1);
}

transcribe(input, output);
