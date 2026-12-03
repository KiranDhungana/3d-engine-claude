// frame size of this reel (16:9 landscape long-form, rendered at 1280x720 and scaled to 1920x1080 by reel.py render)
export const W = 1280, H = 720, ASPECT = W / H;
export const BAND = [598 / 720, 652 / 720];   // the caption band (fractions of the height), checked by the frame check
export const CAPTIONS_ON = false;              // long-form: no burned-in captions (YouTube makes its own)
