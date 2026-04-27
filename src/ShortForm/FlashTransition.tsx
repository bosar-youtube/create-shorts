import React from "react";
import { useCurrentFrame, interpolate, useVideoConfig } from "remotion";

interface FlashTransitionProps {
  startFrame: number;
  durationInFrames?: number;
}

export const FlashTransition: React.FC<FlashTransitionProps> = ({
  startFrame,
  durationInFrames = 4,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0 || relativeFrame >= durationInFrames) return null;

  const opacity = interpolate(
    relativeFrame,
    [0, 1, durationInFrames],
    [0, 0.9, 0],
    { extrapolateRight: "clamp" }
  );

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width,
        height,
        backgroundColor: "#FFFFFF",
        opacity,
        zIndex: 20,
      }}
    />
  );
};
