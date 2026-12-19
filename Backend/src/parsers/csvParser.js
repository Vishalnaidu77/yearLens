import { parse } from 'csv-parse/sync';
import { detectPrivateMarker, extractDateHint, normalizeText } from '../utils/textUtils.js';

const DATE_COLS = ['date', 'timestamp', 'day', 'month', 'created_at', 'when', 'period'];
const AMOUNT_COLS = ['amount', 'cost', 'price', 'spend', 'value', 'total', 'hours', 'minutes', 'duration', 'score', 'count', 'metric'];
const CATEGORY_COLS = ['category', 'type', 'tag', 'group', 'project', 'status', 'mood'];
const DESC_COLS = ['description', 'note', 'notes', 'title', 'name', 'event', 'activity', 'summary', 'item', 'merchant', 'memo'];
const PRIVATE_COLS = ['private', 'is_private', 'isprivate', 'confidential'];

function pickColumn(headers, candidates) {
  const lower = headers.map((h) => h.toLowerCase().trim());
  for (const c of candidates) {
    const idx = lower.findIndex((h) => h === c || h.includes(c));
    if (idx !== -1) return headers[idx];
  }
  return null;
}

/**
 * Parses activity, expense, or metric CSV exports into compact evidence items
 * plus a deterministic monthly rollup summary so the LLM sees totals accurately.
 */
export function parseCsvContent(rawContent, { sourceName, sourceType = 'csv', defaultYear, isPrivate = false }) {
  const cleaned = normalizeText(rawContent).trim();
  if (!cleaned) return [];

  let rows;
  try {
    rows = parse(cleaned, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      bom: true,
    });
  } catch (err) {
    throw new Error(`Could not parse CSV "${sourceName}": ${err.message}`);
  }

  if (!Array.isArray(rows) || rows.length === 0) return [];

  const headers = Object.keys(rows[0]);
  const dateCol = pickColumn(headers, DATE_COLS);
  const amountCol = pickColumn(headers, AMOUNT_COLS);
  const catCol = pickColumn(headers, CATEGORY_COLS);
  const descCol = pickColumn(headers, DESC_COLS);
  const privCol = pickColumn(headers, PRIVATE_COLS);

  const items = [];
  const monthlyTotals = new Map();
  const cappedRows = rows.slice(0, 250);

  for (const row of cappedRows) {
    const rawDate = dateCol ? row[dateCol] : '';
    const dateHint = extractDateHint(rawDate || Object.values(row).join(' '), defaultYear);
    const desc = descCol ? row[descCol] : '';
    const cat = catCol ? row[catCol] : '';
    const amtRaw = amountCol ? row[amountCol] : '';
    const numericAmt = amtRaw !== '' ? Number(String(amtRaw).replace(/[^0-9.-]/g, '')) : NaN;

    const flagValue = privCol ? String(row[privCol] ?? '').toLowerCase().trim() : '';
    const rowPrivate =
      Boolean(isPrivate) ||
      ['true', '1', 'yes', 'private', 'y'].includes(flagValue) ||
      detectPrivateMarker(`${desc} ${cat}`);

    // Build compact readable summary for the row
    const parts = [];
    if (cat) parts.push(`[${cat}]`);
    if (desc) parts.push(desc);
    if (amtRaw !== '') parts.push(`${amountCol}: ${amtRaw}`);

    if (parts.length === 0) {
      parts.push(
        Object.entries(row)
          .filter(([, v]) => String(v).trim() !== '')
          .slice(0, 6)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')
      );
    }

    const text = parts.join(' — ').slice(0, 500);
    if (!text) continue;

    // Accumulate monthly deterministic totals ONLY for non-private rows in rollups
    if (!rowPrivate && dateHint.month) {
      const entry = monthlyTotals.get(dateHint.month) || { count: 0, sum: 0, categories: new Map() };
      entry.count += 1;
      if (Number.isFinite(numericAmt)) {
        entry.sum += numericAmt;
      }
      if (cat) {
        entry.categories.set(cat, (entry.categories.get(cat) || 0) + 1);
      }
      monthlyTotals.set(dateHint.month, entry);
    }

    items.push({
      sourceName,
      sourceType,
      date: dateHint.date,
      month: dateHint.month,
      text,
      tags: cat ? [String(cat).toLowerCase().replace(/\s+/g, '_').slice(0, 28)] : ['csv'],
      isPrivate: rowPrivate,
    });
  }

  // Add compact deterministic monthly rollup items to improve analytical precision
  if (monthlyTotals.size > 0 && amountCol) {
    const rollupLines = [...monthlyTotals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, stats]) => {
        const topCat = [...stats.categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const sumStr = stats.sum !== 0 ? ` | total ${amountCol}: ${Math.round(stats.sum * 100) / 100}` : '';
        const catStr = topCat ? ` | top category: ${topCat}` : '';
        return `${month}: ${stats.count} entries${sumStr}${catStr}`;
      });

    items.unshift({
      sourceName: `${sourceName} (Summary)`,
      sourceType,
      date: null,
      month: null,
      text: `Monthly rollup of non-private rows from ${sourceName}: ${rollupLines.join('; ')}`,
      tags: ['rollup', 'csv'],
      isPrivate: false,
    });
  }

  return items;
}
