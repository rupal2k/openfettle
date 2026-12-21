import { PLACES } from './places.js';
import { isCrisis } from './crisis.js';

const STOP = new Set('i me my the a an to of is am are do does how what where when can could should in on at for and or it its with about this that'.split(' '));

const words = (s) => String(s ?? '').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !STOP.has(w));
// whole-word, or prefix either way when the shorter side has 4+ letters ("stressed" ~ "stress")
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

export function matchPlaces(text, places = PLACES, max = 3) {
  const q = words(text);
  if (!q.length) return [];
  const has = (w) => q.some((t) => same(t, w));
  return places
    .map((p, i) => {
      let score = 0;
      for (const k of p.keywords) {
        const kw = words(k);
        if (kw.length && kw.every(has)) score += 3 * kw.length;
      }
      for (const w of words(p.name)) if (has(w)) score += 1;
      return { id: p.id, score, i };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .map((s) => s.id);
}

export function localAnswer(text) {
  if (isCrisis(text)) return { reply: null, places: ['talk-to-someone'], crisis: true };
  return { reply: null, places: matchPlaces(text), crisis: false };
}
