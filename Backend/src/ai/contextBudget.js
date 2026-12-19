/**
 * Lightweight token estimator (~4 chars/token) for context budgeting.
 */
export function estimateTokens(text = '') {
  return Math.ceil(String(text).length / 4);
}

/**
 * Formats a single evidence record into a compact citation-ready line.
 * Example: [ev_003|2025-03-14|journal.md] Finished API migration late...
 */
export function formatEvidenceLine(e) {
  const when = e.date || e.month || 'undated';
  const priv = e.isPrivate ? '|PRIVATE' : '';
  const snippet = String(e.text || '').replace(/\s+/g, ' ').trim();
  return `[${e.id}|${when}|${e.sourceName}${priv}] ${snippet}`;
}

/**
 * Serializes evidence items into compact newline-delimited prompt text.
 */
export function serializeEvidenceCompact(items = []) {
  const lines = new Array(items.length);
  for (let i = 0; i < items.length; i += 1) {
    lines[i] = formatEvidenceLine(items[i]);
  }
  return lines.join('\n');
}

/**
 * Groups evidence items into chunks staying within maxChunkTokens without creating temporary arrays.
 */
export function chunkEvidenceByBudget(items = [], maxChunkTokens = 6000) {
  const sorted = [...items].sort((a, b) =>
    String(a.date || a.month || '9999').localeCompare(String(b.date || b.month || '9999'))
  );
  const chunks = [];
  let current = [];
  let currentTokens = 0;

  for (const item of sorted) {
    const cost = estimateTokens(formatEvidenceLine(item)) + 2;
    if (current.length > 0 && currentTokens + cost > maxChunkTokens) {
      chunks.push(current);
      current = [];
      currentTokens = 0;
    }
    current.push(item);
    currentTokens += cost;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'what', 'which', 'when',
  'were', 'was', 'have', 'has', 'about', 'most', 'year', 'why', 'how',
]);

/**
 * Ranks and selects the most relevant evidence items for a Q&A question using lightweight keyword scoring.
 */
export function selectRelevantEvidence(question, items = [], maxItems = 45) {
  if (items.length <= maxItems) return items;

  const tokens = [
    ...new Set(
      String(question || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    ),
  ];

  const scored = new Array(items.length);
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const hay = `${item.month || ''} ${item.sourceName} ${(item.tags || []).join(' ')} ${item.text}`.toLowerCase();
    let score = 0;
    for (let t = 0; t < tokens.length; t += 1) {
      if (hay.includes(tokens[t])) score += 3;
    }
    if (item.tags?.includes('rollup')) score += 2;
    if (item.sourceType === 'journal' || item.sourceType === 'retro') score += 0.5;
    scored[i] = { item, score };
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxItems).map((s) => s.item);
}
