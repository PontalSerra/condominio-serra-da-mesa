// Proxy restrito ao RSS público da região. Não aceita URLs fornecidas pelo cliente.
const feed = new URL('https://news.google.com/rss/search');
feed.search = new URLSearchParams({q: '"Niquelândia" OR "Serra da Mesa"', hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419'}).toString();
const headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'apikey'};
const publicKeys = Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}'));
publicKeys.push(Deno.env.get('SUPABASE_ANON_KEY'));
let latest: {xml: string, time: number} | undefined;
let fetching: Promise<string> | undefined;

async function download() {
  const response = await fetch(feed, {signal: AbortSignal.timeout(7500)});
  if (!response.ok) throw new Error('Feed indisponível');
  const xml = await response.text();
  if (!xml.includes('<item>') || !xml.includes('</rss>')) throw new Error('Feed inválido');
  latest = {xml, time: Date.now()};
  return xml;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (request.method !== 'GET') return new Response(null, {status: 405, headers});
  const key = request.headers.get('apikey');
  if (!key || !publicKeys.includes(key)) return new Response(null, {status: 401, headers});
  try {
    const xml = latest && Date.now() - latest.time < 60000 ? latest.xml :
      await (fetching ??= download().finally(() => { fetching = undefined; }));
    return new Response(xml, {headers: {...headers, 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store'}});
  } catch {
    return new Response(null, {status: 503, headers});
  }
});
