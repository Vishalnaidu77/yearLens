import { detectPrivateMarker, extractDateHint, normalizeText } from '../utils/textUtils.js';

const MAX_SNIPPET_LENGTH = 900;

/**
 * Parses markdown, plain text journals, notes, or retrospectives into timestamped chunks.
 * Splits cleanly on headings, horizontal rules, date headers, or blank-line paragraphs.
 */
export function parseTextContent(rawContent, { sourceName, sourceType = 'journal', defaultYear, isPrivate = false }) {
  const cleaned = normalizeText(rawContent).trim();
  if (!cleaned) return [];

  // Split on markdown headings (## ...), horizontal rules (---), or double blank lines
  const rawBlocks = cleaned
    .split(/\n(?=#{1,3}\s+|\d{4}-\d{2}-\d{2}\b|---\s*$)/m)
    .flatMap((block) => {
      if (block.length <= MAX_SNIPPET_LENGTH) return [block];
      // Further break long blocks into paragraphs
      return block.split(/\n{2,}/);
    })
    .map((b) => b.trim())
    .filter((b) => b && b !== '---');

  const records = [];
  let rollingMonth = null;
  let rollingDate = null;

  for (const block of rawBlocks) {
    const firstLine = block.split('\n')[0];
    const hint = extractDateHint(firstLine, defaultYear);
    if (hint.month) rollingMonth = hint.month;
    if (hint.date) rollingDate = hint.date;

    const text = block.replace(/^---\s*/, '').trim();
    if (!text || text.length < 4) continue;

    // Truncate extremely large single paragraphs gracefully
    const snippet = text.length > MAX_SNIPPET_LENGTH ? `${text.slice(0, MAX_SNIPPET_LENGTH)}…` : text;
    const itemPrivate = Boolean(isPrivate || detectPrivateMarker(snippet));

    records.push({
      sourceName,
      sourceType,
      date: hint.date || rollingDate,
      month: hint.month || rollingMonth,
      text: snippet,
      tags: extractTags(snippet),
      isPrivate: itemPrivate,
    });
  }

  return records;
}

function extractTags(text) {
  const matches = text.match(/#([a-zA-Z][a-zA-Z0-9_-]{1,28})/g) || [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))].slice(0, 6);
}
