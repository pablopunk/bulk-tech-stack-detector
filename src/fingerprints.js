import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTRA_HTML_HINTS } from './extra-hints.js';
import { parsePattern, parsePatternList, parsePatternMap } from './patterns.js';

const DEFAULT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'fingerprints');

function asList(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function parseDomRules(raw) {
  if (!raw) return [];
  if (typeof raw === 'string' || Array.isArray(raw)) {
    return asList(raw).map((selector) => ({ selector, exists: true, attributes: [], text: [] }));
  }
  return Object.entries(raw).map(([selector, rule]) => ({
    selector,
    exists: 'exists' in (rule ?? {}),
    attributes: parsePatternMap(rule?.attributes),
    text: parsePatternList(rule?.text),
  }));
}

const MIN_GLOBAL_NAME_LENGTH_TO_AVOID_GENERIC_NAMES = 8;

function distinctiveGlobalNames(jsSpec) {
  return Object.keys(jsSpec ?? {}).filter((key) => /^[A-Za-z_$][\w$]*$/.test(key) && key.length >= MIN_GLOBAL_NAME_LENGTH_TO_AVOID_GENERIC_NAMES);
}

export function compileTechnology(name, spec, categoriesById) {
  return {
    name,
    website: spec.website ?? null,
    cpe: spec.cpe ?? null,
    categories: asList(spec.cats).map((id) => categoriesById.get(String(id))).filter(Boolean),
    url: parsePatternList(spec.url),
    html: [...parsePatternList(spec.html), ...parsePatternList(EXTRA_HTML_HINTS[name])],
    jsGlobals: distinctiveGlobalNames(spec.js),
    text: parsePatternList(spec.text),
    css: parsePatternList(spec.css),
    scriptSrc: parsePatternList(spec.scriptSrc),
    headers: parsePatternMap(spec.headers),
    cookies: parsePatternMap(spec.cookies),
    meta: parsePatternMap(spec.meta),
    dom: parseDomRules(spec.dom),
    implies: asList(spec.implies).map(parsePattern),
    excludes: asList(spec.excludes).map((raw) => parsePattern(raw).source),
    requires: asList(spec.requires).map((raw) => parsePattern(raw).source),
    requiresCategory: asList(spec.requiresCategory).map((id) => categoriesById.get(String(id))).filter(Boolean),
  };
}

export function compileFingerprints(technologiesByName, categoriesJson) {
  const categoriesById = new Map(Object.entries(categoriesJson).map(([id, c]) => [id, c.name]));
  const technologies = new Map();
  for (const [name, spec] of Object.entries(technologiesByName)) {
    technologies.set(name, compileTechnology(name, spec, categoriesById));
  }
  return technologies;
}

export async function loadFingerprints(dir = DEFAULT_DIR) {
  const categories = JSON.parse(await readFile(join(dir, 'categories.json'), 'utf8'));
  const techDir = join(dir, 'technologies');
  const technologiesByName = {};
  for (const file of (await readdir(techDir)).filter((f) => f.endsWith('.json'))) {
    Object.assign(technologiesByName, JSON.parse(await readFile(join(techDir, file), 'utf8')));
  }
  return compileFingerprints(technologiesByName, categories);
}
