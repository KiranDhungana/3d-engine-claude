// frame size of this reel. Portrait Shorts (default): 720x1280, scaled to 1080x1920 by reel.py render.
// Landscape long-form (reel.py new <name> <script> --aspect 16:9 writes the other block): 1280x720 -> 1920x1080, no burned-in captions.
export const W = 720, H = 1280, ASPECT = W / H;
export const BAND = [950 / 1280, 1030 / 1280];   // the caption band (fractions of the height), checked by the frame check
export const CAPTIONS_ON = true;
