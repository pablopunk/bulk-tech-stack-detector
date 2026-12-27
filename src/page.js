import * as cheerio from 'cheerio';

const MAX_HTML_BYTES = 3_000_000;
const MAX_TEXT_CHARS = 200_000;
const MAX_HTML_CHARS_FOR_REGEX = 400_000;
const BROWSER_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
};

export function normalizeUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

function cookieNamesFromSetCookie(setCookieHeaders) {
  return setCookieHeaders.map((line) => line.split('=')[0].trim().toLowerCase()).filter(Boolean);
}

function headAndTail(text, maxChars) {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars / 2) + text.slice(-maxChars / 2);
}

const GLOBAL_DECLARATIONS = [
  /id=["']([A-Za-z_$][\w$]*)["']/g,
  /window[.]([A-Za-z_$][\w$]*)\s{0,3}=[^=]/g,
  /(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s{0,3}=[^=]/g,
];

function globalNamesDeclaredInHtml(html) {
  const names = new Set();
  for (const regex of GLOBAL_DECLARATIONS) for (const match of html.matchAll(regex)) names.add(match[1]);
  return names;
}

export function pageFromHtml({ url, html, headers = {}, cookies = [] }) {
  const $ = cheerio.load(html);
  const meta = {};
  $('meta').each((_, el) => {
    const key = ($(el).attr('name') ?? $(el).attr('property') ?? $(el).attr('http-equiv') ?? '').toLowerCase();
    const content = $(el).attr('content');
    if (key && content !== undefined) meta[key] = [...(meta[key] ?? []), content];
  });
  const scriptSrc = $('script[src]').map((_, el) => $(el).attr('src')).get();
  const css = $('style').map((_, el) => $(el).text()).get();
  const text = $('body').text().replace(/\s+/g, ' ').slice(0, MAX_TEXT_CHARS);
  return { url, html: headAndTail(html, MAX_HTML_CHARS_FOR_REGEX), declaredGlobals: globalNamesDeclaredInHtml(html), headers, cookies, meta, scriptSrc, css, text, $ };
}

async function readBodyCapped(response) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let size = 0;
  while (size < MAX_HTML_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function fetchPage(url, timeoutMs) {
  const response = await fetch(url, { headers: BROWSER_HEADERS, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  const headers = {};
  response.headers.forEach((value, key) => {
    if (key !== 'set-cookie') headers[key] = value;
  });
  const contentType = headers['content-type'] ?? '';
  const html = /html|xml|text\/plain/i.test(contentType) || !contentType ? await readBodyCapped(response) : '';
  const cookies = cookieNamesFromSetCookie(response.headers.getSetCookie?.() ?? []);
  return { statusCode: response.status, contentType, page: pageFromHtml({ url: response.url, html, headers, cookies }) };
}
