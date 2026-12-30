import React from "react";
import { Composition } from "remotion";

import {
  defaultReleaseCardProps,
  ReleaseCard,
  ReleaseCardSchema,
} from "./ReleaseCard";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ReleaseCard"
        component={ReleaseCard}
        durationInFrames={210}
        fps={30}
        width={1280}
        height={720}
        schema={ReleaseCardSchema}
        defaultProps={defaultReleaseCardProps}
      />
      <Composition
        id="ReleaseCardTiming8s"
        component={ReleaseCard}
        durationInFrames={240}
        fps={30}
        width={1280}
        height={720}
        schema={ReleaseCardSchema}
        defaultProps={{
          ...defaultReleaseCardProps,
          metricStartSec: 2.6,
          metricStaggerSec: 0.5,
          rolloutOffsetSec: 1.5,
        }}
      />
      <Composition
        id="ReleaseCardVertical"
        component={ReleaseCard}
        durationInFrames={210}
        fps={30}
        width={720}
        height={1280}
        schema={ReleaseCardSchema}
        defaultProps={defaultReleaseCardProps}
      />
    </>
  );
};
