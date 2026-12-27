const TAG_SEPARATOR = '\\;';

function boundRepeatsToAvoidCatastrophicBacktracking(source) {
  return source
    .replace(/\\\+/g, '__ESCAPED_PLUS__')
    .replace(/\\\*/g, '__ESCAPED_STAR__')
    .replace(/\+/g, '{1,250}')
    .replace(/\*/g, '{0,250}')
    .replace(/__ESCAPED_PLUS__/g, '\\+')
    .replace(/__ESCAPED_STAR__/g, '\\*');
}

function compileRegexOrNull(source) {
  try {
    return new RegExp(boundRepeatsToAvoidCatastrophicBacktracking(source), 'i');
  } catch {
    return null;
  }
}

export function parsePattern(raw) {
  const [source, ...tags] = String(raw).split(TAG_SEPARATOR);
  const pattern = { source, regex: compileRegexOrNull(source), confidence: 100, version: '' };
  for (const tag of tags) {
    const [key, ...rest] = tag.split(':');
    const value = rest.join(':');
    if (key === 'confidence') pattern.confidence = Number(value) || 0;
    if (key === 'version') pattern.version = value;
  }
  return pattern;
}

export function parsePatternList(raw) {
  if (raw === undefined || raw === null) return [];
  return (Array.isArray(raw) ? raw : [raw]).map(parsePattern).filter((p) => p.regex);
}

export function parsePatternMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  return Object.entries(raw).map(([key, value]) => ({ key: key.toLowerCase(), patterns: parsePatternList(value) }));
}

export function resolveVersion(pattern, matchGroups) {
  if (!pattern.version) return '';
  let resolved = pattern.version;
  matchGroups.forEach((group, index) => {
    const ternary = new RegExp(`\\\\${index}\\?([^:]+):(.*)$`).exec(resolved);
    if (ternary) resolved = resolved.replace(ternary[0], group ? ternary[1] : ternary[2]);
    resolved = resolved.replace(new RegExp(`\\\\${index}`, 'g'), group ?? '');
  });
  return resolved.trim();
}

export function matchPattern(pattern, value) {
  if (typeof value !== 'string') return null;
  const groups = pattern.regex.exec(value);
  if (!groups) return null;
  return { confidence: pattern.confidence, version: resolveVersion(pattern, [...groups]) };
}
