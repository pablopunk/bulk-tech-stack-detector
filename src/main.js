import { Actor, log } from 'apify';
import { detectTechnologies, groupByCategory } from './detect.js';
import { loadFingerprints } from './fingerprints.js';
import { fetchPage, normalizeUrl } from './page.js';

const CHARGE_EVENT = 'url-analyzed';
const FREE_URLS_PER_RUN = 10;
const PARALLEL_FETCHES = 10;
const FETCH_TIMEOUT_MS = 25_000;

await Actor.init();

async function exitWithStatusRow(reason) {
  await Actor.pushData({ url: null, error: reason, checkedAt: new Date().toISOString() });
  await Actor.setStatusMessage(reason, { isStatusMessageTerminal: true });
  await Actor.exit();
}

const EXAMPLE_URLS = ['https://wordpress.org', 'https://www.allbirds.com', 'https://nextjs.org'];
const rawInput = (await Actor.getInput()) ?? {};
const input = { ...rawInput, urls: rawInput.urls ?? EXAMPLE_URLS };
const minConfidence = Number.isFinite(input.minConfidence) ? input.minConfidence : 0;
const rawUrls = Array.isArray(input.urls) ? input.urls : [];
const urls = [...new Set(rawUrls.map((u) => normalizeUrl(typeof u === 'string' ? u : u?.url)).filter(Boolean))];
const skipped = rawUrls.length - urls.length;
if (skipped > 0) log.warning(`Skipped ${skipped} empty, duplicate or invalid URLs.`);
if (!urls.length) await exitWithStatusRow('No valid URLs in the input. Add at least one website like example.com to "urls". Nothing was charged.');

const technologies = await loadFingerprints();
log.info(`Loaded ${technologies.size} technology fingerprints.`);
let charged = 0;
let analyzed = 0;
let failed = 0;
let stopReason = null;

async function chargeAndCheckUserLimit() {
  charged += 1;
  if (charged <= FREE_URLS_PER_RUN) return false;
  const result = await Actor.charge({ eventName: CHARGE_EVENT });
  return Boolean(result?.eventChargeLimitReached);
}

function errorRow(url, message, statusCode = null) {
  return { url, finalUrl: null, statusCode, technologyCount: 0, technologyNames: [], technologies: [], categories: {}, error: message, checkedAt: new Date().toISOString() };
}

async function analyzeOne(url) {
  let fetched;
  try {
    fetched = await fetchPage(url, FETCH_TIMEOUT_MS);
  } catch (error) {
    failed += 1;
    const message = error?.name === 'TimeoutError' ? `Timed out after ${FETCH_TIMEOUT_MS / 1000} s` : (error?.cause?.code ?? error?.message ?? String(error));
    await Actor.pushData(errorRow(url, `Could not load the page: ${message}`));
    log.warning(`${url}: ${message}`);
    return;
  }
  const found = detectTechnologies(fetched.page, technologies).filter((t) => t.confidence >= minConfidence);
  const blocked = fetched.statusCode >= 400;
  await Actor.pushData({
    url,
    finalUrl: fetched.page.url,
    statusCode: fetched.statusCode,
    technologyCount: found.length,
    technologyNames: found.map((t) => t.name),
    technologies: found,
    categories: groupByCategory(found),
    error: blocked ? `The site answered HTTP ${fetched.statusCode}; results come from that response only.` : null,
    checkedAt: new Date().toISOString(),
  });
  log.info(`${url}: HTTP ${fetched.statusCode}, ${found.length} technologies`);
  if (blocked) {
    failed += 1;
    return;
  }
  analyzed += 1;
  if (await chargeAndCheckUserLimit()) stopReason = 'Stopped at your spend limit.';
}

const queue = [...urls];
async function worker() {
  while (queue.length && !stopReason) await analyzeOne(queue.shift());
}
await Promise.all(Array.from({ length: Math.min(PARALLEL_FETCHES, urls.length) }, worker));

const summary = `Analyzed ${analyzed} of ${urls.length} URLs, ${failed} failed or blocked.${stopReason ? ` ${stopReason}` : ''}`;
log.info(summary);
await Actor.setStatusMessage(analyzed === 0 ? `No page could be analyzed, nothing was charged. ${summary} See the error column in the dataset.` : summary, { isStatusMessageTerminal: true });
await Actor.exit();
