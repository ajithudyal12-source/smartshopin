const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "with",
]);

/**
 * Splits input text into normalized lowercase alphanumeric tokens,
 * preserving short model/spec tokens (e.g. "5g", "m4", "x1", "ai") while removing stop words.
 */
export function tokenize(text: string): string[] {
  if (!text) return [];
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const tokens: string[] = [];
  for (const token of rawTokens) {
    if (STOP_WORDS.has(token)) continue;
    if (token.length === 1 && !/^\d$/.test(token)) continue;
    tokens.push(token);
  }
  return tokens;
}

/**
 * Tokenizes text and returns unique tokens using a Set for O(1) membership deduplication.
 */
export function tokenizeUnique(text: string): string[] {
  return Array.from(new Set(tokenize(text)));
}

/**
 * Counts term frequencies across a text block in O(T) time.
 */
export function tokenizeWithFrequencies(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokenize(text)) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return counts;
}

/**
 * Normalizes a prefix string for Trie lookup without stripping spaces inside multi-word prefixes.
 */
export function normalizePrefix(prefix: string): string {
  return prefix
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trimStart();
}
