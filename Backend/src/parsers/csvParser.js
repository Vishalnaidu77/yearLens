import { parse } from 'csv-parse/sync';
import { detectPrivateMarker, extractDateHint, inferDateOrder, normalizeText } from '../utils/textUtils.js';

const DATE_COLS = ['date', 'timestamp', 'day', 'month', 'created_at', 'when', 'period'];
const AMOUNT_COLS = ['amount', 'cost', 'price', 'spend', 'value', 'total', 'hours', 'minutes', 'duration', 'count', 'metric'];
const CURRENCY_COLS = ['currency', 'curr', 'unit'];
const RATING_COLS = ['energy_rating', 'energy', 'rating', 'mood_score', 'score'];
const CATEGORY_COLS = ['category', 'type', 'tag', 'group', 'project', 'status', 'mood'];
const TITLE_COLS = ['title', 'name', 'event', 'activity', 'summary', 'item', 'merchant', 'memo'];
const DESC_COLS = ['description', 'note', 'notes', 'body', 'details', 'comment'];
const PRIVATE_COLS = ['private', 'is_private', 'isprivate', 'confidential'];

function pickColumn(headers, candidates) {
  const lower = headers.map((h) => h.toLowerCase().trim());
  for (const c of candidates) {
    const exact = lower.findIndex((h) => h === c);
    if (exact !== -1) return headers[exact];
  }
  for (const c of candidates) {
    const partial = lower.findIndex((h) => h.includes(c));
    if (partial !== -1) return headers[partial];
  }
  return null;
}

/**
 * Detects delimiter (comma, tab, or semicolon) from the first header line.
 */
function detectDelimiter(content) {
  const firstLine = content.split('\n')[0] || '';
  const commas = (firstLine.match(/,/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  if (tabs > commas && tabs >= semis) return '\t';
  if (semis > commas && semis > tabs) return ';';
  return ',';
}

/**
 * Parses activity, expense, journal, or metric CSV/TSV exports into compact evidence items
 * plus a deterministic monthly rollup summary (counts, totals, and average rating).
 */
export function parseCsvContent(rawContent, { sourceName, sourceType = 'csv', defaultYear, isPrivate = false }) {
  const cleaned = normalizeText(rawContent).trim();
  if (!cleaned) return [];

  const delimiter = detectDelimiter(cleaned);

  let rows;
  try {
    rows = parse(cleaned, {
      columns: true,
      delimiter,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      relax_quotes: true,
      bom: true,
    });
  } catch (err) {
    throw new Error(`Could not parse CSV "${sourceName}": ${err.message}`);
  }

  if (!Array.isArray(rows) || rows.length === 0) return [];

  const headers = Object.keys(rows[0]);
  const dateCol = pickColumn(headers, DATE_COLS);
  const amountCol = pickColumn(headers, AMOUNT_COLS);
  const currencyCol = pickColumn(headers, CURRENCY_COLS);
  const ratingCol = pickColumn(headers, RATING_COLS);
  const catCol = pickColumn(headers, CATEGORY_COLS);
  const titleCol = pickColumn(headers, TITLE_COLS);
  const descCol = pickColumn(headers, DESC_COLS);
  const privCol = pickColumn(headers, PRIVATE_COLS);

  const cappedRows = rows.slice(0, 250);
  // Infer MDY vs DMY across the entire date column so 1/8/2025 matches 1/17/2025 accurately
  const dateOrder = dateCol ? inferDateOrder(cappedRows.map((r) => r[dateCol])) : 'mdy';

  const items = [];
  const monthlyTotals = new Map();
  let detectedCurrency = '';

  for (const row of cappedRows) {
    const rawDate = dateCol ? row[dateCol] : '';
    const dateHint = extractDateHint(rawDate || Object.values(row).join(' '), defaultYear, { dateOrder });
    const title = titleCol ? String(row[titleCol] ?? '').trim() : '';
    const desc = descCol ? String(row[descCol] ?? '').trim() : '';
    const cat = catCol ? String(row[catCol] ?? '').trim() : '';
    const currency = currencyCol ? String(row[currencyCol] ?? '').trim() : '';
    const amtRaw = amountCol ? String(row[amountCol] ?? '').trim() : '';
    const ratingRaw = ratingCol ? String(row[ratingCol] ?? '').trim() : '';

    if (currency && !detectedCurrency) detectedCurrency = currency;

    const numericAmt = amtRaw !== '' ? Number(amtRaw.replace(/[^0-9.-]/g, '')) : NaN;
    const numericRating = ratingRaw !== '' ? Number(ratingRaw.replace(/[^0-9.-]/g, '')) : NaN;

    const flagValue = privCol ? String(row[privCol] ?? '').toLowerCase().trim() : '';
    const rowPrivate =
      Boolean(isPrivate) ||
      ['true', '1', 'yes', 'private', 'y'].includes(flagValue) ||
      detectPrivateMarker(`${title} ${desc} ${cat}`);

    // Build compact readable summary preserving title, description, rating, and amount+currency
    const parts = [];
    if (cat) parts.push(`[${cat}]`);
    if (title && desc && title !== desc) {
      parts.push(`${title}: ${desc}`);
    } else if (title || desc) {
      parts.push(title || desc);
    }
    if (ratingRaw !== '') parts.push(`${ratingCol}: ${ratingRaw}`);
    if (amtRaw !== '') parts.push(`${amountCol}: ${amtRaw}${currency ? ` ${currency}` : ''}`);

    if (parts.length === 0) {
      parts.push(
        Object.entries(row)
          .filter(([, v]) => String(v).trim() !== '')
          .slice(0, 6)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')
      );
    }

    const text = parts.join(' — ').slice(0, 600);
    if (!text) continue;

    // Accumulate monthly deterministic totals ONLY for non-private rows in rollups
    if (!rowPrivate && dateHint.month) {
      const entry = monthlyTotals.get(dateHint.month) || {
        count: 0,
        sum: 0,
        ratingSum: 0,
        ratingCount: 0,
        categories: new Map(),
      };
      entry.count += 1;
      if (Number.isFinite(numericAmt)) {
        entry.sum += numericAmt;
      }
      if (Number.isFinite(numericRating)) {
        entry.ratingSum += numericRating;
        entry.ratingCount += 1;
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
      tags: cat ? [cat.toLowerCase().replace(/\s+/g, '_').slice(0, 28)] : ['csv'],
      isPrivate: rowPrivate,
    });
  }

  // Add compact deterministic monthly rollup items to improve analytical precision
  if (monthlyTotals.size > 0 && (amountCol || ratingCol)) {
    const rollupLines = [...monthlyTotals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, stats]) => {
        const topCat = [...stats.categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const bits = [`${stats.count} ${stats.count === 1 ? 'entry' : 'entries'}`];
        if (stats.ratingCount > 0) {
          bits.push(`avg ${ratingCol}: ${Math.round((stats.ratingSum / stats.ratingCount) * 10) / 10}`);
        }
        if (amountCol && stats.sum !== 0) {
          bits.push(`total ${amountCol}: ${Math.round(stats.sum * 100) / 100}${detectedCurrency ? ` ${detectedCurrency}` : ''}`);
        }
        if (topCat) bits.push(`top category: ${topCat}`);
        return `${month}: ${bits.join(' | ')}`;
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
