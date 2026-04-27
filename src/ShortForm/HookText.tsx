import React from "react";
import {
  useCurrentFrame,
  spring,
  useVideoConfig,
  interpolate,
} from "remotion";
import { COLORS } from "./types";

interface HookTextProps {
  text: string;
  startFrame: number;
  durationInFrames: number;
}

export const HookText: React.FC<HookTextProps> = ({
  text,
  startFrame,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const scale = height / 1080;
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0 || relativeFrame > durationInFrames) return null;

  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: { damping: 10, stiffness: 150 },
  });

  const exitOpacity =
    relativeFrame > durationInFrames - 10
      ? interpolate(
          relativeFrame,
          [durationInFrames - 10, durationInFrames],
          [1, 0]
        )
      : 1;

  const scaleAnim = interpolate(enterProgress, [0, 1], [1.1, 1]);

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width,
        height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: `0 ${width * 0.08}px`,
        zIndex: 15,
        opacity: enterProgress * exitOpacity,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(6, 11, 24, 0.85)",
          backdropFilter: "blur(12px)",
          borderRadius: `${16 * scale}px`,
          padding: `${40 * scale}px ${36 * scale}px`,
          border: `${2 * scale}px solid ${COLORS.accent}40`,
          transform: `scale(${scaleAnim})`,
        }}
      >
        <h1
          style={{
            fontFamily: "'Space Grotesk', Arial, sans-serif",
            fontWeight: 700,
            fontSize: `${72 * scale}px`,
            color: COLORS.textPrimary,
            textAlign: "center",
            lineHeight: 1.1,
            letterSpacing: `-${2 * scale}px`,
            margin: 0,
          }}
        >
          {text}
        </h1>
      </div>
    </div>
  );
};
