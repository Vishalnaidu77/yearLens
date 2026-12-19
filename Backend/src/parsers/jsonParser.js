import { detectPrivateMarker, extractDateHint, normalizeText } from '../utils/textUtils.js';

/**
 * Parses structured JSON project logs, retros, or exported records into evidence items.
 */
export function parseJsonContent(rawContent, { sourceName, sourceType = 'project_log', defaultYear, isPrivate = false }) {
  const cleaned = normalizeText(rawContent).trim();
  if (!cleaned) return [];

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Could not parse JSON "${sourceName}": ${err.message}`);
  }

  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.entries)
      ? parsed.entries
      : Array.isArray(parsed?.events)
        ? parsed.events
        : Array.isArray(parsed?.logs)
          ? parsed.logs
          : [parsed];

  const items = [];
  for (const entry of list.slice(0, 250)) {
    if (entry == null) continue;
    if (typeof entry === 'string') {
      const hint = extractDateHint(entry, defaultYear);
      items.push({
        sourceName,
        sourceType,
        date: hint.date,
        month: hint.month,
        text: entry.slice(0, 600),
        tags: ['json'],
        isPrivate: Boolean(isPrivate || detectPrivateMarker(entry)),
      });
      continue;
    }

    if (typeof entry !== 'object') continue;

    const dateRaw = entry.date || entry.timestamp || entry.createdAt || entry.month || '';
    const title = entry.title || entry.summary || entry.project || entry.name || '';
    const body = entry.note || entry.notes || entry.description || entry.body || entry.text || entry.outcome || '';
    const status = entry.status || entry.outcome || '';
    const entryTags = Array.isArray(entry.tags) ? entry.tags.map((t) => String(t).toLowerCase()).slice(0, 5) : ['log'];

    const combinedText = [
      title ? `${title}` : '',
      status && status !== body ? `[${status}]` : '',
      body ? `— ${body}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const text = (combinedText || JSON.stringify(entry)).slice(0, 700);
    const hint = extractDateHint(`${dateRaw} ${text}`, defaultYear);
    const entryPrivate = Boolean(
      isPrivate || entry.private === true || entry.isPrivate === true || detectPrivateMarker(text)
    );

    items.push({
      sourceName,
      sourceType,
      date: hint.date,
      month: hint.month,
      text,
      tags: entryTags,
      isPrivate: entryPrivate,
    });
  }

  return items;
}
