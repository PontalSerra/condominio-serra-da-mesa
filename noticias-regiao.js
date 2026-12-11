// Para alterar os atalhos de Vida no Pontal, edite os endereços abaixo.
export const PORTAIS_REGIONAIS = {
  'Excelência Notícias': 'https://excelencianoticias.com.br/secao/niquelandia/',
  'Portal Serra da Mesa': 'https://www.portalserradamesa.com.br/',
  'G1 Goiás': 'https://g1.globo.com/go/goias/',
  'Prefeitura de Niquelândia': 'https://niquelandia.go.gov.br/'
};

const feed = new URL('https://news.google.com/rss/search');
feed.search = new URLSearchParams({q: '"Niquelândia" OR "Serra da Mesa"', hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419'});
const key = 'pontal.noticias-regiao.v1';
const validade = 30 * 60 * 1000;
const dataLocal = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'});
let memoria, pendente;

function normalizar(items) {
  const vistos = new Set();
  return items.flatMap(item => {
    if (!item || typeof item.title !== 'string') return [];
    let url;
    try { url = new URL(item.url); } catch { return []; }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return [];
    let title = item.title.trim();
    const pos = title.lastIndexOf(' - ');
    const source = String(item.source || (pos > 0 && title.slice(pos + 3)) || url.hostname);
    if (pos > 0 && title.slice(pos + 3) === source) title = title.slice(0, pos);
    const time = Date.parse(item.date);
    if (!title || !Number.isFinite(time)) return [];
    return [{title, source, url: url.href, date: new Date(time).toISOString()}];
  }).sort((a,b) => b.date.localeCompare(a.date)).filter(item => {
    const id = item.title.toLocaleLowerCase('pt-BR') + '|' + item.source;
    if (vistos.has(item.url) || vistos.has(id)) return false;
    vistos.add(item.url); vistos.add(id); return true;
  });
}

// O feed já é regional. Só a manchete de abertura recebe prioridade editorial.
const lago = /\bserra (?:da|de) mesa\b/;
const municipio = /\b(?:niquelandia|muquem)\b/;
const entorno = /\b(?:uruacu|colinas do sul|minacu|campinorte|campinacu|barro alto|goianesia|nova iguacu de goias)\b/;
const pesca = /\b(?:pesc(?:a|as|aria|arias|ador(?:es)?|adora(?:s)?|ar)|piracema|tucunare(?:s)?|pesqueiro(?:s)?)\b/;
const vias = /\b(?:acessos?|estradas?|rodovias?|pontes?|trechos?|trafego|transito|vias?|pistas?|br[- ]?\d+|go[- ]?\d+)\b/;
const bloqueio = /\b(?:interdi[ct]\w*|bloque\w*|desbloque\w*|atol\w*|intransitav\w*|libera\w*|desvio\w*|isolad\w*|rompid\w*|caiu|queda)\b/;
const eventos = /\b(?:festas?|festejos?|festivais|festival|cavalgadas?|folias?|shows?|romarias?|arraia|exposic(?:ao|oes) agropecuarias?|aniversario da cidade)\b/;
const tempo = /\b(?:clima|previsao do tempo|meteorolog\w*|chuvas?|temporais|temporal|estiagem|alagamentos?|enchentes?|ventania|frente fria|onda de calor|umidade|seca)\b/;
const dia = 86400000;

function prioridade(item, agora) {
  const idade = agora - Date.parse(item.date);
  if (idade < 0 || idade > 30 * dia) return 0;
  const titulo = item.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const noLago = lago.test(titulo);
  const local = noLago || municipio.test(titulo);
  const vizinho = entorno.test(titulo);
  const transitorio = tempo.test(titulo) || (vias.test(titulo) && bloqueio.test(titulo));
  if (transitorio && idade > 3 * dia) return 0;
  const tema = noLago || pesca.test(titulo) || eventos.test(titulo) || transitorio;
  if (tema && local) return 5;
  if (tema && vizinho) return 4;
  if (tema) return 3;
  if (local) return 2;
  if (vizinho) return 1;
  return 0.5;
}

export function manchetesDaRegiao(rows, agora = Date.now()) {
  const items = normalizar(rows);
  if (!items.length) return [];
  let melhor = 0, maior = -1;
  for (const [index, item] of items.entries()) {
    const pontos = prioridade(item, agora);
    if (pontos > maior) { melhor = index; maior = pontos; }
  }
  const [primeira] = items.splice(melhor, 1);
  return [primeira, ...items.slice(0, 9)];
}

function salvas() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data && Number.isFinite(data.time) && data.time <= Date.now() && Array.isArray(data.items)) {
      const items = normalizar(data.items);
      if (items.length && (!memoria || memoria.time <= data.time)) memoria = {time: data.time, items};
    }
  } catch { /* Armazenamento indisponível ou registro antigo. */ }
  return memoria;
}

async function baixar(url, tipo, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9500);
  try {
    const response = await fetch(url, {...options, signal: ctrl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!response.ok) throw Error('Fonte indisponível');
    let rows;
    if (tipo === 'rss') {
      const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
      rows = Array.from(xml.querySelectorAll('channel > item'), item => {
        const get = name => item.querySelector(name)?.textContent;
        return {title: get('title'), source: get('source'), date: get('pubDate'), url: get('link')};
      });
    } else {
      const json = await response.json();
      if (json.status !== 'ok' || !Array.isArray(json.items)) throw Error('Resposta inválida');
      rows = json.items.map(item => ({
        title: item.title, url: item.link,
        date: /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(item.pubDate) ? item.pubDate.replace(' ','T') + 'Z' : item.pubDate
      }));
    }
    const items = normalizar(rows);
    if (!items.length) throw Error('Sem manchetes');
    return items;
  } finally { clearTimeout(timer); }
}

async function buscar() {
  const config = window.PONTAL_CONFIG;
  const rssUrl = encodeURIComponent(feed.href);
  const fontes = [];
  if (config?.supabaseUrl && config.supabaseAnonKey) {
    fontes.push(() => baixar(config.supabaseUrl + '/functions/v1/noticias-regiao', 'rss', {headers: {apikey: config.supabaseAnonKey}}));
  }
  fontes.push(() => baixar('https://api.rss2json.com/v1/api.json?rss_url=' + rssUrl, 'json'),
              () => baixar('https://api.allorigins.win/raw?url=' + rssUrl, 'rss'));
  for (const fonte of fontes) {
    try {
      const items = await fonte();
      memoria = {time: Date.now(), items};
      try { localStorage.setItem(key, JSON.stringify(memoria)); } catch { /* Usa memória nesta sessão. */ }
      return memoria;
    } catch { /* Tenta o próximo serviço para o mesmo feed. */ }
  }
  throw Error('Notícias indisponíveis');
}

function linkExterno(texto, url, classe) {
  const link = document.createElement('a');
  Object.assign(link, {href: url, target: '_blank', rel: 'noopener noreferrer', className: classe, textContent: texto});
  return link;
}

if (globalThis.customElements) customElements.define('pontal-noticias', class extends HTMLElement {
  connectedCallback() {
    this.className = 'card noticias-regiao';
    this.innerHTML = '<div class="sect"><h2>Notícias da Região — Niquelândia &amp; Serra da Mesa</h2><button type="button" class="btn sm outline">Atualizar</button></div><div class="noticias-lista noticia-destaque"></div><nav aria-label="Portais da região" class="noticias-portais"></nav><p class="mini muted" role="status"></p><div class="noticias-lista noticias-demais"></div>';
    const nav = this.querySelector('nav');
    for (const [nome,url] of Object.entries(PORTAIS_REGIONAIS)) {
      const link = linkExterno(nome,url,'pill');
      const icon = document.createElement('span'); icon.textContent = '↗'; icon.setAttribute('aria-hidden','true');
      link.append(icon); nav.append(link);
    }
    this.querySelector('button').onclick = () => this.carregar(true);
    this.carregar(false);
  }
  mostrar(data) {
    const cards = manchetesDaRegiao(data.items).map(item => {
      const a = linkExterno('',item.url,'community-item noticia');
      const badge = document.createElement('span'); badge.className = 'pill'; badge.textContent = item.source;
      const title = document.createElement('h3'); title.textContent = item.title;
      const date = document.createElement('time'); date.dateTime = item.date; date.textContent = dataLocal.format(new Date(item.date));
      a.append(badge,title,date); return a;
    });
    const primeira = cards.shift();
    this.querySelector('.noticia-destaque').replaceChildren(...(primeira ? [primeira] : []));
    this.querySelector('.noticias-demais').replaceChildren(...cards);
  }
  async carregar(forcar) {
    const status = this.querySelector('[role=status]'), btn = this.querySelector('button');
    const cache = salvas();
    if (cache) {
      this.mostrar(cache);
      status.textContent = 'Atualizado em ' + dataLocal.format(cache.time);
      if (!forcar && Date.now()-cache.time < validade) return;
    }
    btn.disabled = true; status.textContent = 'Buscando notícias…';
    try {
      if (navigator.onLine === false) throw Error('Offline');
      const data = await (pendente ??= buscar().finally(() => { pendente = null; }));
      if (!status.isConnected) return;
      this.mostrar(data); status.textContent = 'Atualizado em ' + dataLocal.format(data.time);
    } catch {
      status.textContent = cache ? 'Sem atualização. Exibindo notícias salvas em ' + dataLocal.format(cache.time) + '.' :
        'As manchetes estão indisponíveis. Tente atualizar ou acesse um dos portais acima.';
    } finally { btn.disabled = false; }
  }
});
