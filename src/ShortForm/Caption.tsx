import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import type { CaptionWord } from "./types";
import { COLORS } from "./types";

interface CaptionProps {
  words: CaptionWord[];
}

export const Caption: React.FC<CaptionProps> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const scale = height / 1080;
  const currentTimeSec = frame / fps;

  // Find which words are currently visible (show words that have started)
  const visibleWords = words.filter((w) => currentTimeSec >= w.start - 0.1);

  // Show last 4-6 words as a rolling window
  const windowSize = 5;
  const recentWords = visibleWords.slice(-windowSize);

  if (recentWords.length === 0) return null;

  return (
    <div
      style={{
        position: "absolute",
        bottom: height * 0.15,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: `0 ${width * 0.06}px`,
        zIndex: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: `${6 * scale}px`,
          maxWidth: width * 0.9,
        }}
      >
        {recentWords.map((word, i) => {
          const wordAge = currentTimeSec - word.start;
          const isNew = wordAge < 0.3;

          const enterProgress = spring({
            frame: Math.max(0, Math.round(wordAge * fps)),
            fps,
            config: { damping: 12, stiffness: 200 },
          });

          const wordScale = isNew
            ? interpolate(enterProgress, [0, 1], [0.8, 1])
            : 1;

          // Highlight the most recently spoken word
          const isCurrentWord =
            currentTimeSec >= word.start && currentTimeSec <= word.end + 0.1;

          return (
            <span
              key={`${word.start}-${i}`}
              style={{
                fontFamily: "Arial Black, Arial, sans-serif",
                fontWeight: 900,
                fontSize: `${52 * scale}px`,
                textTransform: "uppercase",
                color: isCurrentWord
                  ? COLORS.accentWord
                  : COLORS.textPrimary,
                textShadow: `0 ${4 * scale}px ${20 * scale}px rgba(0,0,0,0.9), 0 ${2 * scale}px ${6 * scale}px rgba(0,0,0,0.7)`,
                transform: `scale(${wordScale})`,
                opacity: enterProgress,
                display: "inline-block",
                lineHeight: 1.3,
                transition: "color 0.1s",
              }}
            >
              {word.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
