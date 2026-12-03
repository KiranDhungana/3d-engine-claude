// Usage:
//   node render.mjs stills 0.5,3,7.2 out_dir      -> PNG stills
//   node render.mjs video out.mp4 [fps] [from] [to] -> frames piped to ffmpeg (no audio)
//   MB=1 node render.mjs video ...                    -> no motion blur (default MB=6 sub-frames, SHUTTER=0.4; about 3.5x the render time)
//   node render.mjs check [auto|t1,t2] [check.txt]  -> text QA: framing, faces under captions, blocked views, dark frames
import { chromium } from 'playwright';
import { W, H } from './src/size.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)); // a real path on Windows too
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const port = server.address().port;

// GL=swiftshader forces software WebGL (slow, but works on machines without a usable GPU)
const GL = process.env.GL === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu'];
// CHROME: a Chromium to use when Playwright's own isn't installed (see CLAUDE.md)
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: [...GL, '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/index.html?render=1`);
await page.waitForFunction(() => window.renderAt && window.ready);
await page.evaluate(() => window.ready);
const shot = () => page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, type: 'png' });

const [mode, a, b, c, d, e] = process.argv.slice(2);
if (mode === 'stills') {
  fs.mkdirSync(b, { recursive: true });
  for (const t of a.split(',').map(Number)) {
    const t0 = Date.now();
    await page.evaluate(t => window.renderAt(t), t);
    fs.writeFileSync(path.join(b, `t_${t.toFixed(2)}.png`), await shot());
    console.log('still', t, Date.now() - t0, 'ms');
  }
} else if (mode === 'check') {
  // node render.mjs check [auto | t1,t2,...] [out.txt]: text QA, no pictures. "!" lines need a fix.
  const spans = await page.evaluate(() => window.SHOT_TIMES);
  const times = !a || a === 'auto' ? spans.flatMap(([s, e]) => [s + Math.min(0.2, (e - s) * 0.15), (s + e) / 2, e - Math.min(0.2, (e - s) * 0.15)]) : a.split(',').map(Number);
  const lines = []; let bad = 0;
  for (const t of times) {
    const r = await page.evaluate(t => window.checkAt(t), t);
    lines.push(`S${r.idx + 1} t=${t.toFixed(2)} luma ${r.luma.toFixed(2)} | ${r.line}`);
    for (const f of r.flags) { lines.push(`  ! S${r.idx + 1} t=${t.toFixed(2)} ${f}`); bad++; }
  }
  // faces turned away at one moment are normal; a whole shot without one is not
  { const n = {}; lines.forEach(l => { const m = l.match(/^  ! (S\d+) .*faces: /); if (m) n[m[1]] = (n[m[1]] || 0) + 1; }); for (let i = lines.length - 1; i >= 0; i--) { const m = lines[i].match(/^  ! (S\d+) .*faces: /); if (m && n[m[1]] < 3) { lines.splice(i, 1); bad--; } } }
  // transitions: what was asked, what plays (the engine turns extras into cuts)
  const E = await page.evaluate(() => window.EDGE_INFO || []), used = E.filter(e => e.kind !== 'cut'), dur = spans.length ? spans[spans.length - 1][1] : 1;
  lines.push(`transitions: ${used.length} in ${dur.toFixed(0)} s (${used.map(e => `S${e.shot} ${e.kind}`).join(', ') || 'all cuts'})`);
  for (const e of E.filter(e => e.why)) lines.push(`  note: S${e.shot} ${e.asked} plays as a cut (${e.why})`);
  if (used.length > dur / 7) { lines.push(`  ! more than one transition every 7 s: keep them for changes of place or time, impacts and twists`); bad++; }
  // the hook: the first 3 s should change picture at least twice and open close on the subject
  const H = await page.evaluate(() => window.hookReport ? window.hookReport() : null);
  if (H) {
    // the hook rules (measured on top 3D Shorts, 14M-32M views): a cold open on a PERSON in the story's strangest moment,
    // already moving at frame 1, the picture changing by ~1.5 s and 2+ times in 3 s, and an ending that loops to the start
    lines.push(`hook: ${H.changes} picture changes in the first 3 s, first change at ${H.firstChange} s, person h${H.personH}%, action ${H.action}, biggest subject h${H.biggest}%${H.hook ? ' (marked hook shot)' : ''}${H.loop ? ', loops' : ''}`);
    if (H.changes < 2) { lines.push(`  ! the first 3 s change picture only ${H.changes} times: re-frame the hook subject every ~0.9 s (moves.reframe) or cut sooner`); bad++; }
    if (H.firstChange > 1.6) { lines.push(`  ! the first picture change comes at ${H.firstChange} s: the top Shorts change by ~1.5 s (re-frame or cut sooner)`); bad++; }
    if (H.personH < 20) { lines.push(`  ! no person in the first frame (or too small, h${H.personH}%): cold-open on the hero in the strangest moment of sentence 1 (doing or suffering it), face visible, not an empty object or a wide place`); bad++; }
    if (H.action < 0.05) { lines.push(`  ! nothing moves by itself in the first second (action ${H.action}): the hook must already be happening at t=0 (falling, running, grabbing, reacting), not a still subject with a moving camera`); bad++; }
    if (!H.hook && H.biggest < 35) { lines.push(`  ! the first frame is wide (biggest tagged subject ${H.biggest}% of the height): open close on the hero's face and hands, or mark the close-up shot hook: true`); bad++; }
    if (!H.loop) lines.push(`  note: no loop ending: end the last shot on the hook's subject and framing (the replay then feels seamless) and mark it loop: true`);
  }
  lines.push(`${times.length} frames checked, ${bad} problems`);
  fs.writeFileSync(b || 'check.txt', lines.join('\n') + '\n');
  console.log(lines.filter(l => l.includes('!') || l.startsWith('transitions') || l.startsWith('hook') || l.includes('note:')).join('\n') || 'no problems'); console.log(lines[lines.length - 1]);
} else {
  const fps = Number(b || 30), dur = await page.evaluate(() => window.DURATION);
  const from = Number(c || 0), to = Math.min(Number(d || dur), dur);
  const n0 = Math.round(from * fps), n1 = Math.floor(to * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', a], { stdio: ['pipe', 'inherit', 'inherit'] });
  const T0 = Date.now();
  // Blender stand-ins (blenderSlot) are covered by the Blender shots later: render one, reuse it for the rest of their frames
  const slots = [...fs.readFileSync(path.join(ROOT, 'src', 'shots.js'), 'utf8').matchAll(/\{\s*start:\s*([\d.]+),\s*end:\s*([\d.]+),\s*blender:/g)].map(m => [Number(m[1]), Number(m[2])]);
  let slotBuf = null;
  for (let n = n0; n < n1; n++) {
    if (slots.some(([s, e]) => n / fps >= s && n / fps < e)) {
      if (!slotBuf) { await page.evaluate(t => window.renderAt(t), n / fps); slotBuf = await shot(); }
      if (!ff.stdin.write(slotBuf)) await new Promise(r => ff.stdin.once('drain', r)); continue;
    }
    await page.evaluate(([t, mb, sh, fps]) => window.renderAtBlur ? window.renderAtBlur(t, mb, sh, fps) : window.renderAt(t), [n / fps, Number(process.env.MB || 6), Number(process.env.SHUTTER || 0.4), fps]);
    const buf = await shot();
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (n % 30 === 0) console.log(`frame ${n}/${n1} ${((Date.now() - T0) / (n - n0 + 1)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
}
await browser.close();
server.close();
