import { buildTermRegex } from './privacyFilter.js';

/**
 * Extracts pre-lowercased distinctive phrases from private items once before scanning.
 */
function extractSensitiveSignatures(privateItems = []) {
  const signatures = [];
  for (const item of privateItems) {
    const cleaned = String(item.text || '')
      .replace(/^#+\s*/gm, '')
      .replace(/\[private\]|#private|private:|confidential:/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length < 18) continue;

    const parts = cleaned
      .split(/[.!?\n;—]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 22);

    if (parts.length > 0) {
      for (const part of parts.slice(0, 4)) {
        const phrase = part.slice(0, 64);
        signatures.push({ evidenceId: item.id, phrase, probe: phrase.toLowerCase() });
      }
    } else if (cleaned.length >= 22) {
      const phrase = cleaned.slice(0, 48);
      signatures.push({ evidenceId: item.id, phrase, probe: phrase.toLowerCase() });
    }
  }
  return signatures;
}

/**
 * Pre-compiles non-global regex matchers once per privacy scan to avoid O(fields * terms) recompilation.
 */
function compileTermMatchers(cleanTerms = []) {
  const matchers = [];
  for (const term of cleanTerms) {
    const raw = buildTermRegex(term);
    if (!raw) continue;
    matchers.push({ term, regex: new RegExp(raw.source, 'i') });
  }
  return matchers;
}

/**
 * Collects all visible string fields from a generated story for deterministic scanning.
 */
function collectStoryFields(story) {
  const fields = [];
  if (!story) return fields;
  fields.push({ field: 'title', text: story.title || '' });
  fields.push({ field: 'subtitle', text: story.subtitle || '' });
  fields.push({ field: 'opening', text: story.opening || '' });
  fields.push({ field: 'lookingAhead', text: story.lookingAhead || '' });
  fields.push({ field: 'closingLine', text: story.closingLine || '' });

  for (const [idx, sec] of (story.sections || []).entries()) {
    fields.push({ field: `sections[${idx}].heading`, text: sec.heading || '' });
    fields.push({ field: `sections[${idx}].body`, text: sec.body || '' });
    fields.push({ field: `sections[${idx}].highlightStat`, text: sec.highlightStat || '' });
  }
  for (const [idx, moment] of (story.memorableMoments || []).entries()) {
    fields.push({ field: `memorableMoments[${idx}]`, text: moment || '' });
  }
  return fields;
}

/**
 * Deterministically verifies that a generated story contains no private terms
 * and no copied phrases from items marked isPrivate.
 */
export function verifyStoryPrivacy({ story, privateItems = [], excludedInsights = [], privacyTerms = [], termRedactions = 0 }) {
  const cleanTerms = privacyTerms.map((t) => String(t).trim()).filter((t) => t.length >= 2);
  const termMatchers = compileTermMatchers(cleanTerms);
  const signatures = extractSensitiveSignatures(privateItems);
  const fields = collectStoryFields(story);
  const findings = [];

  for (const { field, text } of fields) {
    if (!text) continue;
    const lowerText = text.toLowerCase();

    for (const { term, regex } of termMatchers) {
      if (regex.test(text)) {
        findings.push({
          type: 'redacted_term',
          field,
          match: term,
          message: `Found redacted term "${term}" in ${field}.`,
        });
      }
    }

    for (const sig of signatures) {
      if (lowerText.includes(sig.probe)) {
        findings.push({
          type: 'private_snippet',
          field,
          evidenceId: sig.evidenceId,
          match: sig.phrase,
          message: `Text in ${field} closely matches private item ${sig.evidenceId}.`,
        });
      }
    }
  }

  return {
    verified: findings.length === 0,
    excludedItemsCount: privateItems.length,
    excludedInsightsCount: excludedInsights.length,
    excludedTermsCount: cleanTerms.length,
    termRedactionsApplied: termRedactions,
    findings,
    checkedAt: new Date().toISOString(),
  };
}
