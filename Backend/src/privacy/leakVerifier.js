import { buildTermRegex } from './privacyFilter.js';

/**
 * Extracts distinctive phrases from private items to detect accidental leakage
 * in generated shareable stories (ignoring generic short filler phrases).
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

    // Split into clauses/sentences and collect distinctive substrings
    const parts = cleaned
      .split(/[.!?\n;—]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 22);

    for (const part of parts.slice(0, 4)) {
      signatures.push({
        evidenceId: item.id,
        phrase: part.slice(0, 64),
      });
    }

    // Fallback: take a core slice if no sentence delimiter existed
    if (parts.length === 0 && cleaned.length >= 22) {
      signatures.push({
        evidenceId: item.id,
        phrase: cleaned.slice(0, 48),
      });
    }
  }
  return signatures;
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
  const signatures = extractSensitiveSignatures(privateItems);
  const fields = collectStoryFields(story);
  const findings = [];

  for (const { field, text } of fields) {
    if (!text) continue;
    const lowerText = text.toLowerCase();

    for (const term of cleanTerms) {
      const regex = buildTermRegex(term);
      if (regex && regex.test(text)) {
        findings.push({
          type: 'redacted_term',
          field,
          match: term,
          message: `Found redacted term "${term}" in ${field}.`,
        });
      }
    }

    for (const sig of signatures) {
      const probe = sig.phrase.toLowerCase();
      if (probe.length >= 22 && lowerText.includes(probe)) {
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
