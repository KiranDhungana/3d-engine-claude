// frame size of this reel (16:9 landscape, rendered at 1280x720 and scaled to 1920x1080 by reel.py render)
export const W = 1280, H = 720, ASPECT = W / H;
// caption band (fractions of the height), checked by the frame check
export const BAND = [598 / 720, 652 / 720];
export const CAPTIONS_ON = false;   // long-form: no burned-in captions (YouTube makes its own)
