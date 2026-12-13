import React from "react";
import { AbsoluteFill, Audio, Composition, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { A, FADE, sceneFrames, totalFrames, vo } from "./lib";
import { SCENES } from "./scenes";

const Demo: React.FC = () => {
  const f = useCurrentFrame();
  const black = Math.max(interpolate(f, [0, 10], [1, 0], { extrapolateRight: "clamp" }), interpolate(f, [totalFrames - 20, totalFrames], [0, 1], { extrapolateLeft: "clamp" }));
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <TransitionSeries>
        {SCENES.map((Scene, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: FADE })} /> : null}
            <TransitionSeries.Sequence durationInFrames={sceneFrames[i]}>
              <Scene />
              <Sequence from={A}><Audio src={staticFile(vo[i].file)} /></Sequence>
            </TransitionSeries.Sequence>
          </React.Fragment>
        ))}
      </TransitionSeries>
      <AbsoluteFill style={{ background: "#000", opacity: black, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <Composition id="Demo" component={Demo} durationInFrames={totalFrames} fps={30} width={1920} height={1080} />
);
