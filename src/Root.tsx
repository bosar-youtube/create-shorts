import { Composition } from "remotion";
import { ShortFormVideo } from "./ShortForm/ShortFormVideo";
import type { ShortFormConfig } from "./ShortForm/types";

const defaultConfig: ShortFormConfig = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 1800,
  sourceFile: "clip.mp4",
  title: "Test Short",
  segments: [
    {
      id: "1",
      type: "speaker",
      startFrame: 0,
      durationInFrames: 1800,
      sourceFile: "clip.mp4",
      sourceStartSec: 0,
    },
  ],
  captions: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ShortForm"
        component={ShortFormVideo}
        durationInFrames={defaultConfig.durationInFrames}
        fps={defaultConfig.fps}
        width={defaultConfig.width}
        height={defaultConfig.height}
        defaultProps={{ config: defaultConfig }}
        calculateMetadata={({ props }) => {
          return {
            durationInFrames: props.config.durationInFrames,
            fps: props.config.fps,
            width: props.config.width,
            height: props.config.height,
          };
        }}
      />
    </>
  );
};
