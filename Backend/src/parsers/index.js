import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseCsvContent } from './csvParser.js';
import { parseIcsContent } from './icsParser.js';
import { parseJsonContent } from './jsonParser.js';
import { parseTextContent } from './textParser.js';

export const ALLOWED_EXTENSIONS = new Set(['.md', '.txt', '.csv', '.ics', '.json']);

/**
 * Infers source type from filename extension.
 * @param {string} filename
 * @returns {'csv'|'ics'|'json'|'journal'}
 */
export function inferSourceType(filename = '') {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.csv') return 'csv';
  if (ext === '.ics') return 'ics';
  if (ext === '.json') return 'json';
  return 'journal';
}

/**
 * Parses a single uploaded or pasted source into normalized raw evidence items.
 */
export function parseSource({ name, content, sourceType, defaultYear, isPrivate = false }) {
  const safeName = String(name || 'Untitled Source').slice(0, 120);
  const type = sourceType || inferSourceType(safeName);

  if (type === 'csv') {
    return parseCsvContent(content, { sourceName: safeName, sourceType: 'csv', defaultYear, isPrivate });
  }
  if (type === 'ics') {
    return parseIcsContent(content, { sourceName: safeName, sourceType: 'ics', defaultYear, isPrivate });
  }
  if (type === 'json') {
    return parseJsonContent(content, { sourceName: safeName, sourceType: 'project_log', defaultYear, isPrivate });
  }
  return parseTextContent(content, { sourceName: safeName, sourceType: type, defaultYear, isPrivate });
}

/**
 * Computes a short content hash for deduplication.
 */
export function fingerprintItem(item) {
  const normalized = `${item.month || ''}|${item.date || ''}|${String(item.text || '').toLowerCase().replace(/\s+/g, ' ').trim()}`;
  return createHash('sha256').update(normalized).digest('hex').slice(0, 16);
}

/**
 * Deduplicates parsed items against existing workspace evidence and assigns stable IDs (ev_001...).
 */
export function assignEvidenceIds(newItems, existingEvidence = [], sourceId) {
  const seen = new Set(existingEvidence.map((e) => e.fingerprint));
  let maxNum = 0;
  for (const e of existingEvidence) {
    const m = String(e.id || '').match(/^ev_(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }

  const accepted = [];
  let duplicatesSkipped = 0;

  for (const raw of newItems) {
    const fp = fingerprintItem(raw);
    if (seen.has(fp)) {
      duplicatesSkipped += 1;
      continue;
    }
    seen.add(fp);
    maxNum += 1;
    accepted.push({
      id: `ev_${String(maxNum).padStart(3, '0')}`,
      sourceId,
      sourceName: raw.sourceName,
      sourceType: raw.sourceType,
      date: raw.date || null,
      month: raw.month || null,
      text: raw.text,
      tags: raw.tags || [],
      isPrivate: Boolean(raw.isPrivate),
      fingerprint: fp,
    });
  }

  return { accepted, duplicatesSkipped };
}
