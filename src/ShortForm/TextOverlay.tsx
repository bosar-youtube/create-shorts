import React from "react";
import {
  useCurrentFrame,
  interpolate,
  spring,
  useVideoConfig,
} from "remotion";
import { COLORS } from "./types";

interface TextOverlayProps {
  text: string;
  startFrame: number;
  durationInFrames: number;
  position?: "top" | "center" | "bottom";
}

export const TextOverlay: React.FC<TextOverlayProps> = ({
  text,
  startFrame,
  durationInFrames,
  position = "top",
}) => {
  const frame = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const scale = height / 1080;
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0 || relativeFrame > durationInFrames) return null;

  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: { damping: 12, stiffness: 180 },
  });

  const exitStart = durationInFrames - 8;
  const exitOpacity =
    relativeFrame > exitStart
      ? interpolate(relativeFrame, [exitStart, durationInFrames], [1, 0])
      : 1;

  const translateY = interpolate(enterProgress, [0, 1], [30, 0]);

  const positionStyle: React.CSSProperties =
    position === "top"
      ? { top: height * 0.1 }
      : position === "bottom"
        ? { bottom: height * 0.25 }
        : { top: "50%", transform: `translateY(calc(-50% + ${translateY}px))` };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        padding: `0 ${width * 0.06}px`,
        opacity: enterProgress * exitOpacity,
        zIndex: 8,
        ...positionStyle,
        ...(position !== "center"
          ? { transform: `translateY(${translateY}px)` }
          : {}),
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(8px)",
          borderRadius: `${12 * scale}px`,
          padding: `${16 * scale}px ${28 * scale}px`,
          borderLeft: `${3 * scale}px solid ${COLORS.accent}`,
        }}
      >
        <span
          style={{
            fontFamily: "'DM Sans', Arial, sans-serif",
            fontWeight: 600,
            fontSize: `${32 * scale}px`,
            color: COLORS.textPrimary,
            lineHeight: 1.3,
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
};
