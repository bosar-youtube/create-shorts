import React from "react";
import { useVideoConfig } from "remotion";
import { COLORS } from "./types";

// Edit this to customize your banner
const BANNER_TEXT = "Follow me on YouTube";
const CHANNEL_HANDLE = "@your-handle"; // Change to your YouTube handle

export const YouTubeBanner: React.FC = () => {
  const { width, height } = useVideoConfig();
  const scale = height / 1920;

  const videoNativeHeight = (width * 9) / 16;
  const remainingSpace = height - videoNativeHeight;
  const bannerHeight = remainingSpace * 0.45;

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: bannerHeight,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 16 * scale,
        backgroundColor: "#060B18",
        zIndex: 5,
      }}
    >
      {/* YouTube logo - 3x size */}
      <svg
        width={120 * scale}
        height={84 * scale}
        viewBox="0 0 28 20"
        fill="none"
      >
        <rect width="28" height="20" rx="4" fill="#FF0000" />
        <path d="M11 5.5V14.5L19 10L11 5.5Z" fill="white" />
      </svg>

      {/* Text */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8 * scale,
        }}
      >
        <span
          style={{
            fontFamily: "'Space Grotesk', Arial, sans-serif",
            fontWeight: 700,
            fontSize: 72 * scale,
            color: COLORS.textPrimary,
            lineHeight: 1.1,
            letterSpacing: -1,
          }}
        >
          {BANNER_TEXT}
        </span>
        <span
          style={{
            fontFamily: "'DM Sans', Arial, sans-serif",
            fontWeight: 500,
            fontSize: 48 * scale,
            color: COLORS.textSecondary,
            lineHeight: 1.1,
          }}
        >
          {CHANNEL_HANDLE}
        </span>
      </div>
    </div>
  );
};
