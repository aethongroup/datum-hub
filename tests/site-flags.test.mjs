// The Live/Draft chip must say what the company site says, and the check that proves it must be able to fail.
//
// Measured 2026-12-23: the company site served six product cards while fleet.json called CORTEX a draft and
// REDLINE live. Both chips were checkable in one click and both were wrong. The fixture below is that page's
// own array, cut down to the cards, so this test pins the parse and the comparison to the shape the company
// site actually serves rather than to one we would like it to serve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { companyNames, normalizeName, compareSiteFlags, disagreements } from '../site-flags.mjs';

const COMPANY_PAGE = `... const P=[ {id:"sentrix",n:"IDENT",a:"#22d3ee",b:"#8b5cf6",s:"live",img:"sentrix"}, ` +
  `{id:"prism",n:"PRISM",a:"#a78bfa",b:"#22d3ee",s:"beta",img:"prism"}, ` +
  `{id:"lucid",n:"LUCID AI",a:"#2dd4bf",b:"#d946ef",s:"beta",img:"lucid"}, ` +
  `{id:"eon",n:"EON",a:"#f59e0b",b:"#818cf8",s:"livebeta",img:"eon"}, ` +
  `{id:"cortex",n:"CORTEX",a:"#34d399",b:"#059669",s:"beta",img:"cortex"}, ` +
  `{id:"ferry",n:"FERRY",a:"#60a5fa",b:"#3b82f6",s:"live",img:"ferry"}]; const TX={en:{...`;

const fleet = JSON.parse(readFileSync(new URL('../fleet.json', import.meta.url), 'utf8'));

test('the company site\'s own cards are read by name, not by id', () => {
  const names = companyNames(COMPANY_PAGE);
  assert.equal(names.size, 6);
  // The company site files IDENT's card under "sentrix"; the registry calls the product IDENT.
  assert.equal(names.get('IDENT').id, 'sentrix');
  assert.ok(names.has('CORTEX'));
});

test('a name carries its product in the first word', () => {
  assert.equal(normalizeName('LUCID AI'), 'LUCID');
  assert.equal(normalizeName('  EON '), 'EON');
});

test('every registry row agrees with the company site as it serves today', () => {
  const rows = compareSiteFlags(fleet.products, companyNames(COMPANY_PAGE));
  assert.equal(rows.length, fleet.products.length);
  assert.deepEqual(disagreements(rows), []);
});

test('a flag that disagrees is found, and named', () => {
  // The defect this file exists for: CORTEX listed on the company site, marked a draft in the registry.
  const broken = fleet.products.map(p => p.id === 'cortex' ? { ...p, site: false } : p);
  const bad = disagreements(compareSiteFlags(broken, companyNames(COMPANY_PAGE)));
  assert.equal(bad.length, 1);
  assert.equal(bad[0].id, 'cortex');
  assert.equal(bad[0].listed, true);
  assert.equal(bad[0].site, false);
});

test('a page with no cards in it reads as nothing, never as "nothing is listed"', () => {
  // The CLI refuses an empty list with exit 3 for this reason: silence is not agreement.
  assert.equal(companyNames('').size, 0);
  assert.equal(companyNames('<html><body>maintenance</body></html>').size, 0);
});
