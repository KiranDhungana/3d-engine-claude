import React from 'react';

// The picture's shape. Landscape is the 1920 x 1080 world seen whole; portrait (1080 x 1920, for Shorts, Reels and
// TikTok) is a tall window onto the same world: at the widest it shows the world's full height and the middle third
// of its width, k screen pixels per world unit. Sets are drawn once for both; ledger shots squeeze the cast toward
// the middle and place their screen text for the shape they are in. An episode picks it with "format": "portrait".

export type Frame = { w: number; h: number; k: number; portrait: boolean };
export const LANDSCAPE: Frame = { w: 1920, h: 1080, k: 1, portrait: false };
export const PORTRAIT: Frame = { w: 1080, h: 1920, k: 1920 / 1080, portrait: true };
export const frameOf = (format?: string): Frame => (format === 'portrait' ? PORTRAIT : LANDSCAPE);

export const FrameCtx = React.createContext<Frame>(LANDSCAPE);
export const useFrame = () => React.useContext(FrameCtx);
