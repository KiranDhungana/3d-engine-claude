import React from 'react';
import { defineEpisode, Timeline, LookDef, HudChip, FONT } from '../../engine';
import timeline from './timeline.json';
import { S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12 } from './shots';

// The power's look. PAUSE: the picture drains to a cold blue-grey and goes very slightly soft at the edges, a
// PAUSED chip blinks top left and a frame counter sits frozen bottom right. Only Pip moves (that's in the shots).
const pauseLook: LookDef = {
  grade: (lv) => `saturate(${1 - 0.7 * lv}) hue-rotate(${12 * lv}deg) brightness(${1 - 0.06 * lv}) contrast(${1 + 0.06 * lv})`,
  Overlay: ({ f }) => (
    <g>
      <rect x={0} y={0} width={1920} height={1080} fill="#9CC4FF" opacity={0.06} />
      <HudChip f={f} label="PAUSED" icon="pause" />
      <text x={1820} y={1010} textAnchor="end" fontFamily={FONT.ui} fontSize={30} fill="#F6EFE3" opacity={0.6}>
        00:00:00
      </text>
    </g>
  ),
};

export const pause = defineEpisode('Pause', {
  timeline: timeline as Timeline,
  shots: { S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12 },
  looks: { pause: pauseLook },
});
