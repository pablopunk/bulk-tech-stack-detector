import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectTechnologies, groupByCategory } from '../src/detect.js';
import { compileFingerprints } from '../src/fingerprints.js';
import { pageFromHtml, normalizeUrl } from '../src/page.js';
import { matchPattern, parsePattern } from '../src/patterns.js';

const CATEGORIES = { 1: { name: 'CMS' }, 12: { name: 'JavaScript frameworks' }, 27: { name: 'Programming languages' }, 31: { name: 'CDN' } };
const FINGERPRINTS = compileFingerprints({
  WordPress: { cats: [1], meta: { generator: '^WordPress(?: ([\\d.]+))?\\;version:\\1' }, scriptSrc: ['/wp-(?:content|includes)/'], implies: ['PHP'] },
  PHP: { cats: [27], headers: { 'X-Powered-By': '^php/?([\\d.]+)?\\;version:\\1' } },
  Cloudflare: { cats: [31], headers: { Server: '^cloudflare$' } },
  'Next.js': { cats: [12], js: { __NEXT_DATA__: '' } },
  Generic: { cats: [12], js: { baseUrl: '' } },
  Plugin: { cats: [1], html: ['plugin-marker'], requires: ['Drupal'] },
  Angular: { cats: [12], dom: { '[ng-version]': { attributes: { 'ng-version': '^([\\d.]+)\\;version:\\1' } } } },
  Ternary: { cats: [12], html: ['ternary-(beta)?x\\;version:\\1?2.0-beta:1.0'] },
}, CATEGORIES);

function page(html, headers = {}) {
  return pageFromHtml({ url: 'https://example.com/', html, headers });
}

test('parses tags and resolves versions, including ternaries', () => {
  assert.deepEqual(matchPattern(parsePattern('^nginx/?([\\d.]+)?\\;version:\\1\\;confidence:50'), 'nginx/1.25.3'), { confidence: 50, version: '1.25.3' });
  assert.equal(detectTechnologies(page('ternary-betax'), FINGERPRINTS).find((t) => t.name === 'Ternary').version, '2.0-beta');
  assert.equal(detectTechnologies(page('ternary-x'), FINGERPRINTS).find((t) => t.name === 'Ternary').version, '1.0');
});

test('detects from meta, scripts, headers and dom, and adds implied technologies', () => {
  const html = '<html><head><meta name="generator" content="WordPress 6.7.1"><script src="/wp-includes/js/a.js"></script></head><body><div ng-version="17.2.0"></div></body></html>';
  const found = detectTechnologies(page(html, { server: 'cloudflare', 'x-powered-by': 'PHP/8.3.1' }), FINGERPRINTS);
  const byName = Object.fromEntries(found.map((t) => [t.name, t]));
  assert.equal(byName.WordPress.version, '6.7.1');
  assert.equal(byName.PHP.version, '8.3.1');
  assert.equal(byName.Angular.version, '17.2.0');
  assert.ok(byName.Cloudflare);
  assert.deepEqual(groupByCategory(found).CMS, ['WordPress']);
});

test('infers JavaScript globals from static HTML and drops technologies whose requirement is missing', () => {
  const found = detectTechnologies(page('<script id="__NEXT_DATA__" type="application/json">{}</script> plugin-marker <script>baseUrl = 1</script>'), FINGERPRINTS);
  assert.deepEqual(found.map((t) => t.name), ['Next.js']);
  assert.equal(found[0].confidence, 75);
});

test('normalizes URLs and rejects junk', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com/');
  assert.equal(normalizeUrl(' http://a.b/c '), 'http://a.b/c');
  assert.equal(normalizeUrl('localhost'), null);
  assert.equal(normalizeUrl(''), null);
});
