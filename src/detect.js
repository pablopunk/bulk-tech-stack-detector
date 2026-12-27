import { matchPattern } from './patterns.js';

function matchesInValues(patterns, values) {
  const hits = [];
  for (const pattern of patterns) {
    for (const value of values) {
      const hit = matchPattern(pattern, value);
      if (hit) {
        hits.push(hit);
        break;
      }
    }
  }
  return hits;
}

function matchesInKeyedValues(rules, valuesByKey) {
  return rules.flatMap(({ key, patterns }) => {
    if (!(key in valuesByKey)) return [];
    const values = [valuesByKey[key]].flat();
    return matchesInValues(patterns, values);
  });
}

function cookiesAsKeyedValues(cookieNames) {
  return Object.fromEntries(cookieNames.map((name) => [name, '']));
}

function domMatches(rules, $) {
  const hits = [];
  for (const rule of rules) {
    let elements;
    try {
      elements = $(rule.selector);
    } catch {
      continue;
    }
    if (!elements.length) continue;
    if (rule.exists) hits.push({ confidence: 100, version: '' });
    for (const { key, patterns } of rule.attributes) {
      const values = elements.map((_, el) => $(el).attr(key)).get().filter((v) => v !== undefined);
      hits.push(...matchesInValues(patterns, values));
    }
    if (rule.text.length) hits.push(...matchesInValues(rule.text, elements.map((_, el) => $(el).text()).get()));
  }
  return hits;
}

function hitsForTechnology(tech, page) {
  return [
    ...matchesInValues(tech.url, [page.url]),
    ...matchesInValues(tech.html, [page.html]),
    ...matchesInValues(tech.text, [page.text]),
    ...matchesInValues(tech.css, page.css),
    ...tech.jsGlobals.filter((name) => page.declaredGlobals.has(name)).map(() => ({ confidence: 75, version: '' })),
    ...matchesInValues(tech.scriptSrc, page.scriptSrc),
    ...matchesInKeyedValues(tech.headers, page.headers),
    ...matchesInKeyedValues(tech.cookies, cookiesAsKeyedValues(page.cookies)),
    ...matchesInKeyedValues(tech.meta, page.meta),
    ...domMatches(tech.dom, page.$),
  ];
}

function mostSpecificVersion(versions) {
  return versions.filter(Boolean).sort((a, b) => b.length - a.length || b.localeCompare(a))[0] ?? null;
}

function addDetection(detected, name, confidence, version, impliedBy = null) {
  const existing = detected.get(name);
  if (!existing) {
    detected.set(name, { confidence: Math.min(100, confidence), versions: version ? [version] : [], impliedBy });
    return true;
  }
  const before = existing.confidence;
  existing.confidence = Math.min(100, existing.confidence + confidence);
  if (version) existing.versions.push(version);
  if (!impliedBy) existing.impliedBy = null;
  return existing.confidence !== before;
}

function addImpliedTechnologies(detected, technologies) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, found] of [...detected]) {
      for (const implied of technologies.get(name)?.implies ?? []) {
        if (!technologies.has(implied.source) || detected.has(implied.source)) continue;
        const version = implied.version && !implied.version.includes('\\') ? implied.version : '';
        addDetection(detected, implied.source, Math.min(found.confidence, implied.confidence), version, name);
        changed = true;
      }
    }
  }
}

function removeUnmetRequirementsAndExclusions(detected, technologies) {
  const detectedCategories = () => new Set([...detected.keys()].flatMap((n) => technologies.get(n)?.categories ?? []));
  let changed = true;
  while (changed) {
    changed = false;
    const categories = detectedCategories();
    for (const name of [...detected.keys()]) {
      const tech = technologies.get(name);
      const missingRequirement = tech.requires.some((required) => !detected.has(required));
      const missingCategory = tech.requiresCategory.length && !tech.requiresCategory.some((c) => categories.has(c));
      if (missingRequirement || missingCategory) {
        detected.delete(name);
        changed = true;
      }
    }
  }
  for (const name of [...detected.keys()]) {
    for (const excluded of technologies.get(name)?.excludes ?? []) detected.delete(excluded);
  }
}

export function detectTechnologies(page, technologies) {
  const detected = new Map();
  for (const tech of technologies.values()) {
    for (const hit of hitsForTechnology(tech, page)) addDetection(detected, tech.name, hit.confidence, hit.version);
  }
  addImpliedTechnologies(detected, technologies);
  removeUnmetRequirementsAndExclusions(detected, technologies);
  return [...detected].map(([name, found]) => {
    const tech = technologies.get(name);
    return {
      name,
      version: mostSpecificVersion(found.versions),
      confidence: found.confidence,
      categories: tech.categories,
      website: tech.website,
      cpe: tech.cpe,
      impliedBy: found.impliedBy,
    };
  }).sort((a, b) => b.confidence - a.confidence || a.name.localeCompare(b.name));
}

export function groupByCategory(technologies) {
  const groups = {};
  for (const tech of technologies) {
    for (const category of tech.categories) groups[category] = [...(groups[category] ?? []), tech.name];
  }
  return groups;
}
