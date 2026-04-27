import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Sequence,
  Audio,
  staticFile,
  useVideoConfig,
} from "remotion";
import { Caption } from "./Caption";
import { TextOverlay } from "./TextOverlay";
import { HookText } from "./HookText";
import { YouTubeBanner } from "./YouTubeBanner";
import type { ShortFormConfig, CaptionWord } from "./types";

export const ShortFormVideo: React.FC<{ config: ShortFormConfig }> = ({
  config,
}) => {
  const { height } = useVideoConfig();
  const allWords: CaptionWord[] = config.captions.flatMap((g) => g.words);

  // Layout: 16:9 video centered, banner fills top third of remaining space, captions at bottom
  // Video height in 9:16 frame: width / (16/9) = width * 9/16
  const videoNativeHeight = (config.width * 9) / 16;
  const remainingSpace = height - videoNativeHeight;
  const bannerHeight = remainingSpace * 0.45; // top 45% of remaining space
  const captionZone = remainingSpace * 0.55; // bottom 55% for captions
  const videoZoneTop = bannerHeight;
  const videoZoneHeight = height - bannerHeight - captionZone;

  return (
    <AbsoluteFill style={{ backgroundColor: "#060B18" }}>
      {/* Single Audio element */}
      <Audio
        src={staticFile(config.sourceFile)}
        startFrom={Math.round(
          config.segments[0].sourceStartSec * config.fps
        )}
      />

      {/* YouTube banner at top */}
      <YouTubeBanner />

      {/* Video in the center zone - always letterbox (full 16:9 preserved) */}
      {config.segments.map((seg) => (
        <Sequence
          key={seg.id}
          from={seg.startFrame}
          durationInFrames={seg.durationInFrames}
          name={`seg-${seg.id}`}
          premountFor={30}
        >
          {seg.type === "hook-text" ? (
            <AbsoluteFill style={{ backgroundColor: "#060B18" }}>
              <HookText
                text={seg.hookText || ""}
                startFrame={0}
                durationInFrames={seg.durationInFrames}
              />
            </AbsoluteFill>
          ) : (
            <div
              style={{
                position: "absolute",
                top: videoZoneTop,
                left: 0,
                right: 0,
                height: videoZoneHeight,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <OffthreadVideo
                muted
                pauseWhenBuffering
                src={staticFile(seg.sourceFile)}
                startFrom={Math.round(seg.sourceStartSec * config.fps)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
              />
            </div>
          )}

          {seg.textOverlay && (
            <TextOverlay
              text={seg.textOverlay}
              startFrame={15}
              durationInFrames={seg.durationInFrames - 20}
              position="center"
            />
          )}
        </Sequence>
      ))}

      {/* Captions in the bottom zone */}
      {allWords.length > 0 && (
        <Sequence
          from={0}
          durationInFrames={config.durationInFrames}
          name="captions"
        >
          <Caption words={allWords} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
