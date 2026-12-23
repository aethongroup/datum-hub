#!/usr/bin/env node
/* The Live/Draft chip is a claim about the company site, so it is checked against the company site.
 *
 * Measured 2026-12-23: the company site served six product cards - IDENT, PRISM, LUCID AI, EON, CORTEX,
 * FERRY - while fleet.json marked CORTEX false and REDLINE true. So the hub called CORTEX a Draft with
 * CORTEX listed on the company site beside it, and called REDLINE Live while the company site did not
 * list it at all. Two chips a reader could check in one click, and both wrong.
 *
 * `site` is a hand-typed boolean about another site's contents, which is a fact that will always drift:
 * the company site adds or drops a product without touching this repository, and nothing here notices.
 * So this reads the company site's own list and compares it with the registry - by name rather than by
 * id, because the company site still files IDENT's card under "sentrix".
 *
 * Exit: 0 every row agrees, 1 a row disagrees (both sides printed), 3 the company site could not be
 * read or carried no product cards. Exit 3 is not a pass: a check that goes green when it cannot
 * measure is protection that has quietly stopped.
 *
 * usage: node site-flags.mjs [--url https://datumhq.pages.dev/] [--fleet fleet.json]
 *                            [--attempts 3] [--pause-ms 4000]
 */
import { readFileSync } from 'node:fs';

export const COMPANY_URL = 'https://datumhq.pages.dev/';

/* The company site draws its products from one array of cards in the page it serves: {id:"sentrix",n:"IDENT"...}.
   Read by the pair rather than by position, so a reformat does not empty the list - and an empty list is
   refused below rather than read as "the company site lists nothing". */
export function companyNames(html) {
  const names = new Map();
  const re = /\{id:"([a-z0-9-]+)",n:"([^"]+)"/g;
  let m;
  while ((m = re.exec(String(html || '')))) names.set(normalizeName(m[2]), { shown: m[2], id: m[1] });
  return names;
}

/* A name, not an id: the two sites disagree about ids on purpose (IDENT is "sentrix" there). The first
   word carries the product - "LUCID AI" is LUCID - and the rest of the string is decoration. */
export function normalizeName(name) {
  return String(name || '').trim().split(/\s+/)[0].replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function compareSiteFlags(products, names) {
  return (products || []).map(p => ({
    id: p.id,
    name: p.name,
    site: !!p.site,
    listed: names.has(normalizeName(p.name))
  }));
}

export function disagreements(rows) {
  return rows.filter(r => r.site !== r.listed);
}

function flag(value) { return value ? 'live' : 'draft'; }

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function readCompany(url, attempts, pause) {
  let last = '';
  for (let i = 1; i <= attempts; i++) {
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}cb=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
      if (!res.ok) { last = `the company site answered ${res.status}`; }
      else {
        const html = await res.text();
        const names = companyNames(html);
        if (names.size) return { names, attempt: i };
        last = `the company site answered ${res.status} with no product cards in it`;
      }
    } catch (e) {
      last = `the company site did not answer: ${e && e.message ? e.message : e}`;
    }
    if (i < attempts) await new Promise(r => setTimeout(r, pause));
  }
  return { names: null, reason: last };
}

async function main() {
  const url = arg('url', COMPANY_URL);
  const fleetPath = arg('fleet', 'fleet.json');
  const attempts = Number(arg('attempts', '3'));
  const pause = Number(arg('pause-ms', '4000'));

  const fleet = JSON.parse(readFileSync(fleetPath, 'utf8'));
  const products = fleet.products || [];
  const { names, reason, attempt } = await readCompany(url, attempts, pause);

  if (!names) {
    console.log(`COULD-NOT-RUN after ${attempts} read(s): ${reason}. This is not a pass - the registry was not compared with anything.`);
    process.exit(3);
  }

  const rows = compareSiteFlags(products, names);
  const bad = disagreements(rows);

  console.log(`company site ${url} - ${names.size} product card(s): ${[...names.values()].map(v => v.shown).sort().join(', ')}`);
  for (const r of rows) {
    console.log(`  ${r.id.padEnd(8)} ${String(r.name).padEnd(8)} registry: ${flag(r.site).padEnd(5)}  company site: ${(r.listed ? 'listed' : 'not listed').padEnd(10)} ${r.site === r.listed ? 'ok' : 'DISAGREE'}`);
  }

  if (!bad.length) {
    console.log(`every one of the ${rows.length} rows agrees with the company site.`);
    process.exit(0);
  }

  const what = bad.map(r => `${r.id} should be ${flag(r.listed)}`).join(', ');
  console.log(`${bad.length} of ${rows.length} rows disagree with the company site: ${what}.`);
  process.exit(1);
}

if (process.argv[1] && process.argv[1].endsWith('site-flags.mjs')) main();
