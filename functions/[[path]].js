/* A path that cannot exist must answer data, not the hub's own page.
 *
 * Measured 2026-12-28 20:24 EET: datum-hub-4o8.pages.dev answered /nope.json, /nope-xyz.js, /api/nope and
 * /missing/app.js with 200 and its 4,563-byte index.html. A program that asked for data read success and got a
 * page it cannot parse, and a monitor that checked the status saw a healthy site. That is the defect written in
 * aethon-desktop's docs/RULE-a-blank-is-not-an-answer.md, "The third case: a catch-all is not a route".
 *
 * This site's fallback is deliberate for the chooser and for every page route the app owns, so those are left
 * exactly as they are: only a path that asks for data is touched. A real document is served before this
 * function can see it, and a real JSON answer from a route under /api/ is returned untouched - the rule is that
 * a data path never comes back as the HTML shell, not that every data path is a 404.
 *
 * The shape is the one already live on CORTEX and DATUM TV (cortex/site-src/functions/[[path]].js,
 * datum-tv/functions/[[path]].js).
 */
export async function onRequest(context) {
  const res = await context.next();
  const url = new URL(context.request.url);
  const p = url.pathname;
  // A path that asks for data: an /api/ route, or a document ending in .json.
  if (!/^\/api\//.test(p) && !/\.json$/i.test(p)) return res;
  const type = (res.headers.get('content-type') || '').toLowerCase();
  // A real JSON answer - a document that shipped, or a route that answered in data - is the contract already.
  if (type.includes('json')) return res;
  // A definite refusal is a decision, not a swallow: only the two fallback shapes are rewritten.
  if (res.status !== 404 && res.status !== 200) return res;
  return new Response(JSON.stringify({ error: 'not found', path: p }), {
    status: 404,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
