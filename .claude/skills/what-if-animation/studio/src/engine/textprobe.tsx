import React, { useLayoutEffect, useRef } from 'react';
import { useFrame } from './frame';

// The text check, inside the page (scripts/textcheck.mjs turns it on). After each frame is laid out it measures every
// visible <text> on screen and logs what a person would notice but a contact sheet at thumbnail size hides:
//   (set dressing is skipped: only signs, big lettering, labels, titles and props count)
//   cut   text cut off by the frame edge          overlap  two texts on top of each other
//   face  text drawn over a character's face      behind   text hidden behind a character or a background person
// Characters are found by their markers: data-wi="cast" (a whole character), "face" (its head), "extra" (background people).
type Box = { x0: number; y0: number; x1: number; y1: number };
const area = (b: Box) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
const inter = (a: Box, b: Box): Box => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const iarea = (a: Box, b: Box) => area(inter(a, b));

export const TextProbe: React.FC<{ f: number }> = ({ f }) => {
  const ref = useRef<HTMLDivElement>(null);
  const F = useFrame();
  useLayoutEffect(() => {
    const root = ref.current?.parentElement;
    if (!root) return;
    const R = root.getBoundingClientRect();
    const sx = F.w / R.width;
    const sy = F.h / R.height;
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return { x0: (r.left - R.left) * sx, y0: (r.top - R.top) * sy, x1: (r.right - R.left) * sx, y1: (r.bottom - R.top) * sy };
    };
    const opacity = (el: Element) => {
      let o = 1;
      for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
        o *= parseFloat(cs.opacity || '1');
      }
      const cs = getComputedStyle(el);
      if (cs.fill === 'none' && parseFloat(cs.strokeWidth || '0') < 3) return 0; // a glow outline, not the text itself
      return o;
    };
    const FRAME: Box = { x0: 0, y0: 0, x1: F.w, y1: F.h };
    const texts: { el: Element; s: string; b: Box; sign: boolean; set: boolean }[] = [];
    root.querySelectorAll('svg text').forEach((el) => {
      const s = (el.textContent ?? '').trim();
      if (!s) return;
      const b = box(el);
      if (area(b) < 4 || iarea(b, FRAME) <= 0 || opacity(el) < 0.25) return;
      // set dressing (a price on a menu, a number on a shelf) may be cropped or hidden like any background detail;
      // signs (data-wi="sign"), big lettering, and everything outside the set (labels, titles, props) are checked
      const sign = !!el.closest('[data-wi="sign"]');
      if (el.closest('[data-wi="set"]') && !sign && b.y1 - b.y0 < 40) return;
      if (el.closest('[data-blur]')) return; // a whip's motion-blurred frames: nothing there can be read
      // the same words drawn twice in one place (a glow, a shadow) count once
      if (texts.some((o) => o.s === s && iarea(o.b, b) > 0.7 * Math.min(area(o.b), area(b)))) return;
      texts.push({ el, s, b, sign, set: !!el.closest('[data-wi="set"]') });
    });
    const issues: string[] = [];
    const name = (s: string) => `"${s.length > 28 ? s.slice(0, 26) + '…' : s}"`;
    for (const t of texts) {
      const over = Math.max(-t.b.x0, -t.b.y0, t.b.x1 - F.w, t.b.y1 - F.h);
      if (over > 3 && (t.sign || !t.set)) issues.push(`cut|${name(t.s)} is cut off by the frame edge (${Math.round(over)}px outside)`);
    }
    for (let i = 0; i < texts.length; i++)
      for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i], b = texts[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (iarea(a.b, b.b) > 0.2 * Math.min(area(a.b), area(b.b))) issues.push(`overlap|${name(a.s)} and ${name(b.s)} overlap`);
      }
    const after = (a: Element, b: Element) => !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING); // a drawn after b
    root.querySelectorAll('[data-wi="face"]').forEach((face) => {
      if (face.closest('[data-blur]')) return; // a face inside a transition is moving, scaled or blurred: nothing to keep clear of
      const fb = box(face);
      if (area(fb) < 50) return;
      const body: Box = { x0: fb.x0 - 0.1 * (fb.x1 - fb.x0), y0: fb.y0, x1: fb.x1 + 0.1 * (fb.x1 - fb.x0), y1: fb.y1 + 2.2 * (fb.y1 - fb.y0) };
      for (const t of texts) {
        if (after(t.el, face)) {
          // the face is a circle: count the share of the text's box that lies on it (a rotated head's box is too big)
          const cx = (fb.x0 + fb.x1) / 2, cy = (fb.y0 + fb.y1) / 2, r = Math.min(fb.x1 - fb.x0, fb.y1 - fb.y0) / 2;
          let on = 0;
          for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) {
            const x = t.b.x0 + ((t.b.x1 - t.b.x0) * (i + 0.5)) / 6, y = t.b.y0 + ((t.b.y1 - t.b.y0) * (k + 0.5)) / 4;
            if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) on++;
          }
          if (on / 24 > 0.2) issues.push(`face|${name(t.s)} covers a character's face`);
        } else if (t.sign && iarea(t.b, body) > 0.35 * area(t.b)) issues.push(`behind|${name(t.s)} is hidden behind a character`);
      }
    });
    root.querySelectorAll('[data-wi="extra"]').forEach((ex) => {
      const eb = box(ex);
      for (const t of texts) if (t.sign && !after(t.el, ex) && iarea(t.b, eb) > 0.35 * area(t.b)) issues.push(`behind|${name(t.s)} is hidden behind a background person`);
    });
    // eslint-disable-next-line no-console
    console.debug('WI_TEXT ' + JSON.stringify({ f, n: texts.length, issues: [...new Set(issues)] }));
  });
  return <div ref={ref} style={{ display: 'none' }} />;
};
