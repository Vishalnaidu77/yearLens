/**
 * Lightweight token estimator (~4 chars/token) for context budgeting.
 */
export function estimateTokens(text = '') {
  return Math.ceil(String(text).length / 4);
}

/**
 * Serializes evidence items into a compact, citation-ready format for LangChain prompts.
 * Example: [ev_003|2025-03-14|journal.md] Finished API migration late...
 */
export function serializeEvidenceCompact(items = []) {
  return items
    .map((e) => {
      const when = e.date || e.month || 'undated';
      const priv = e.isPrivate ? '|PRIVATE' : '';
      const snippet = String(e.text || '').replace(/\s+/g, ' ').trim();
      return `[${e.id}|${when}|${e.sourceName}${priv}] ${snippet}`;
    })
    .join('\n');
}

/**
 * Groups evidence items into chunks staying within maxChunkTokens.
 * Used for map-reduce summarization when the user uploads large full-year exports.
 */
export function chunkEvidenceByBudget(items = [], maxChunkTokens = 6000) {
  const sorted = [...items].sort((a, b) => String(a.date || a.month || '9999').localeCompare(String(b.date || b.month || '9999')));
  const chunks = [];
  let current = [];
  let currentTokens = 0;

  for (const item of sorted) {
    const line = serializeEvidenceCompact([item]);
    const cost = estimateTokens(line) + 2;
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

/**
 * Ranks and selects the most relevant evidence items for a Q&A question using lightweight keyword scoring
 * so prompts stay lean and fast while keeping full evidence precision.
 */
export function selectRelevantEvidence(question, items = [], maxItems = 45) {
  if (items.length <= maxItems) return items;

  const stopWords = new Set(['the', 'and', 'for', 'that', 'this', 'with', 'from', 'what', 'which', 'when', 'were', 'was', 'have', 'has', 'about', 'most', 'year', 'why', 'how']);
  const tokens = String(question || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));

  const scored = items.map((item) => {
    const hay = `${item.month || ''} ${item.sourceName} ${(item.tags || []).join(' ')} ${item.text}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 3;
    }
    if (item.tags?.includes('rollup')) score += 2; // Keep summary rollups for accuracy
    if (item.sourceType === 'journal' || item.sourceType === 'retro') score += 0.5;
    return { item, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((s) => s.item);
}
