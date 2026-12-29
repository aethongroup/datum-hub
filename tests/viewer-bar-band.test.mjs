// The phone's way out of a program owns a strip of its own, and nothing overlays the program.
//
// Measured 2026-12-17 at 390px wide: the floating pill sat on top of PRISM's last dock item, so the way out
// covered a control - a person reaching for STUDIO would have left the program instead. Only at 390, which is
// why a desktop frame never showed it. This reads ui/style.css and refuses the shape that caused it: a
// coarse-pointer viewer that draws the program over the whole viewport and floats the bar on top of it.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const css = readFileSync(new URL('../ui/style.css', import.meta.url), 'utf8');

const block = (() => {
  const start = css.indexOf('@media (pointer: coarse){');
  assert.ok(start >= 0, 'the coarse-pointer viewer rules are gone');
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') { depth--; if (depth === 0) return css.slice(start, i + 1); }
  }
  throw new Error('unbalanced coarse-pointer block');
})();

const rule = sel => {
  const at = block.indexOf(sel + '{');
  if (at < 0) return null;
  return block.slice(block.indexOf('{', at) + 1, block.indexOf('}', at)).trim();
};

// 1. Neither element may be taken out of the column: a fixed bar over a fixed frame is the overlay itself.
//    A .viewer-body rule may be absent here - the base rule already gives it flex:1 - but if it is present it
//    must not take the frame out of the column either.
for (const sel of ['.viewer-bar', '.viewer-body']) {
  const body = rule(sel);
  if (body === null) { assert.equal(sel, '.viewer-body', `the coarse-pointer block no longer styles ${sel}`); continue; }
  assert.doesNotMatch(body, /position\s*:\s*fixed/, `${sel} is fixed again, which is how the pill came to sit over a program control: ${body}`);
  assert.doesNotMatch(body, /inset\s*:\s*0/, `${sel} covers the whole viewport again: ${body}`);
}

// 2. The bar is the last row of the column, so the frame - which keeps flex:1 - ends where it begins.
assert.match(rule('.viewer-bar'), /order\s*:\s*2/, 'the bar is not placed after the program: ' + rule('.viewer-bar'));

// 3. And it reads as a strip rather than a hole: a surface, an edge, and the home-indicator space.
const bar = rule('.viewer-bar');
assert.match(bar, /border-top/, 'a reserved band with no edge reads as part of the program: ' + bar);
// The surface may be written in the rule or held in a token - the day look moved it to --scrim - but it has
// to resolve to a colour with alpha, or the band is a hole rather than a strip. Resolving the token here is
// what keeps this a check about the band rather than about how the colour was spelled.
const surfaceOf = decl => {
  const m = decl.match(/background\s*:\s*([^;]+)/);
  if (!m) return null;
  const value = m[1].trim();
  if (/^rgba?\(/.test(value)) return value;
  const token = value.match(/^var\(\s*(--[\w-]+)\s*\)$/);
  if (!token) return null;
  const defs = [...css.matchAll(new RegExp(token[1].replace(/[-]/g, '\\-') + '\\s*:\\s*([^;}]+)', 'g'))]
    .map(x => x[1].trim());
  return defs.find(d => /^rgba?\(/.test(d)) || null;
};
const surface = surfaceOf(bar);
const hasAlpha = value => {
  if (!value) return false;
  const rgba = value.match(/rgba\(([^)]*)\)/);
  if (!rgba) return false;
  const parts = rgba[1].split(',').map(x => x.trim());
  return parts.length === 4 && parseFloat(parts[3]) < 1;
};
assert.ok(hasAlpha(surface), 'the band has no surface with alpha: ' + bar + ' -> ' + surface);
assert.match(bar, /safe-area-inset-bottom/, 'the band ignores the home indicator: ' + bar);
assert.match(bar, /min-height\s*:\s*0/, 'the desktop .bar min-height turns the row back into a band: ' + bar);

// 3b. The row earns its height: the way out is a word in it, and the program's name is on it. A reserved band
//     whose only content is a dot in the corner is a dead strip, which is the defect that replaced the first one.
const narrowStart = css.indexOf('@media (pointer: coarse) and (max-width:479px){');
assert.ok(narrowStart > 0, 'the narrow phone rules are gone');
const narrow = css.slice(narrowStart, css.indexOf('}', css.indexOf('{', narrowStart)) + 1);
assert.doesNotMatch(narrow, /#program-back\s*\{[^}]*display\s*:\s*none/, 'the way out is hidden behind a control again: ' + narrow);
assert.doesNotMatch(rule('.viewer-bar .catalogue-title') || '', /display\s*:\s*none/,
  'the row does not say which program the person is in: ' + (rule('.viewer-bar .catalogue-title') || 'no rule'));

// 4. The desktop keeps the bar it had: the coarse block is the only place this changes.
assert.doesNotMatch(css.slice(0, css.indexOf('@media (pointer: coarse){')), /\.viewer-bar\{[^}]*position\s*:\s*fixed/,
  'the desktop bar was made fixed as well');

console.log('bar    :', bar.replace(/\s+/g, ' '));
console.log('body   :', (rule('.viewer-body') || 'flex:1 (unchanged, from the base rule)'));
console.log('PASS: the phone bar is the last row of the column, so no program control can sit under it');
