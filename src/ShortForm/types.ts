export interface CaptionWord {
  word: string;
  start: number; // seconds
  end: number;
  highlight?: boolean; // accent word
}

export interface CaptionGroup {
  words: CaptionWord[];
  startFrame: number;
  durationInFrames: number;
}

export interface Segment {
  id: string;
  type: "speaker" | "broll" | "hook-text" | "transition";
  visualType: "talking-head" | "screen-share" | "mixed";
  startFrame: number;
  durationInFrames: number;
  sourceFile: string;
  sourceStartSec: number; // where to start in the source video (seconds)
  textOverlay?: string;
  hookText?: string;
}

export interface ShortFormConfig {
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  sourceFile: string;
  segments: Segment[];
  captions: CaptionGroup[];
  title: string;
}

// Brand colors
export const COLORS = {
  background: "#060B18",
  accent: "#4F6AFF",
  accentWord: "#FF6B35",
  textPrimary: "#FFFFFF",
  textSecondary: "#94A3B8",
};
