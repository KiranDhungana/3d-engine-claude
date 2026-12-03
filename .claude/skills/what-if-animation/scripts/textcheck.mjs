// The text check (after cth9191/animate's textcheck): renders sampled frames of an episode with the in-page probe
// (src/engine/textprobe.tsx) and lists every piece of text that is cut off by the frame, overlaps other text, covers a
// character's face, or is hidden behind a character. Contact sheets miss these: a cropped sign reads as "fine" small.
// Run from the studio folder (what-if-studio):
//   node <skill>/scripts/textcheck.mjs <slug> [--every 10] [--from 0] [--to 60]     (seconds for --from / --to)
//     [--keep <dir> --scale 0.1875]   keep the rendered frames (f<frame>.jpg) for review.py: one render pass for both
// Writes out/<slug>/qa/textcheck.txt (summary first line) and exits 0; qa.py runs it and adds the findings to its notes.
// Allow a deliberate case in episode.json: "textIgnore": [["A3", "why"]]  (a shot id; its findings print as allowed).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve('package.json'));
const { bundle } = require('@remotion/bundler');
const { renderFrames, selectComposition } = require('@remotion/renderer');

const args = process.argv.slice(2);
const slug = args[0];
if (!slug) throw new Error('usage: node textcheck.mjs <slug> [--every 10] [--from s] [--to s]');
const opt = (k, d) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d);
const every = Math.max(1, opt('--every', 10));
const keep = args.includes('--keep') ? path.resolve(args[args.indexOf('--keep') + 1]) : null;
const scale = opt('--scale', 0.1);
const ep = JSON.parse(fs.readFileSync(path.resolve('src/episodes', slug, 'episode.json'), 'utf8'));
const tl = JSON.parse(fs.readFileSync(path.resolve('src/episodes', slug, 'timeline.json'), 'utf8'));
const fps = tl.fps;
const from = Math.round(opt('--from', 0) * fps);
const to = Math.min(tl.total - 1, Math.round(opt('--to', tl.total / fps) * fps));
const ignore = new Map((ep.textIgnore ?? []).map(([id, why]) => [id, why]));
const shotAt = (f) => (tl.segments.find((s) => s.a <= f && f < s.b) ?? {}).shot ?? '?';

// Remotion echoes every browser log line; keep the probe's lines (and Remotion's memory notes) out of the output
for (const stream of [process.stdout, process.stderr]) {
  const write = stream.write.bind(stream);
  stream.write = (chunk, ...rest) => (/WI_TEXT|[Mm]emory|docker run/.test(String(chunk)) ? true : write(chunk, ...rest));
}
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const inputProps = { textProbe: true };
const composition = await selectComposition({ serveUrl, id: ep.id, inputProps });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wi-text-'));
const seen = new Map(); // "shot|issue" -> {shot, kind, msg, first, n}
let frames = 0;
await renderFrames({
  serveUrl, composition, inputProps, logLevel: 'error', outputDir: tmp, imageFormat: 'jpeg', jpegQuality: keep ? 80 : 10, scale,
  frameRange: [from, to], everyNthFrame: every, onStart: () => {}, onFrameUpdate: () => {},
  onBrowserLog: (log) => {
    if (!log.text.startsWith('WI_TEXT ')) return;
    const { f, issues } = JSON.parse(log.text.slice(8));
    frames++;
    const shot = shotAt(f);
    for (const it of issues) {
      const [kind, msg] = it.split('|');
      const k = `${shot}|${msg.replace(/\(\d+px outside\)/, '')}`; // one line per problem per shot, however many frames
      const e = seen.get(k);
      if (e) { e.n++; e.first = Math.min(e.first, f); if (msg.length > e.msg.length || msg > e.msg) e.msg = msg; } else seen.set(k, { shot, kind, msg, first: f, n: 1 });
    }
  },
});
if (keep) {
  // renderFrames names files by position; give them their frame numbers (from, from + every, ...)
  fs.rmSync(keep, { recursive: true, force: true });
  fs.mkdirSync(keep, { recursive: true });
  const files = fs.readdirSync(tmp).filter((n) => /\.jpe?g$/.test(n)).sort((a, b) => Number(a.match(/(\d+)\.jpe?g$/)[1]) - Number(b.match(/(\d+)\.jpe?g$/)[1]));
  // copy, not rename: the temp folder can be on another drive than the studio (C: and D: on Windows)
  files.forEach((n, i) => fs.copyFileSync(path.join(tmp, n), path.join(keep, `f${String(from + i * every).padStart(6, '0')}.jpg`)));
}
fs.rmSync(tmp, { recursive: true, force: true });

const rows = [...seen.values()].sort((a, b) => a.first - b.first);
const bad = rows.filter((r) => !ignore.has(r.shot));
const LABEL = { cut: 'CUT OFF', overlap: 'OVERLAP', face: 'OVER FACE', behind: 'HIDDEN' };
const lines = rows.map((r) => `${ignore.has(r.shot) ? 'ok (allowed)' : LABEL[r.kind] ?? r.kind}  ${r.shot} at ${(r.first / fps).toFixed(1)}s${r.n > 1 ? ` (${r.n} frames)` : ''}: ${r.msg}${ignore.has(r.shot) ? ` [${ignore.get(r.shot)}]` : ''}`);
const head = `textcheck: ${frames} frames checked (every ${every}), ${bad.length} problem${bad.length === 1 ? '' : 's'} in ${new Set(bad.map((r) => r.shot)).size} shots`;
const qa = path.resolve('out', slug, 'qa');
fs.mkdirSync(qa, { recursive: true });
fs.writeFileSync(path.join(qa, 'textcheck.txt'), [head, ...lines].join('\n') + '\n');
console.log(head);
for (const l of lines) console.log('  ' + l);
if (frames === 0) console.log('  (no probe output: is src/engine/textprobe.tsx in the engine and Episode wired to it?)');
