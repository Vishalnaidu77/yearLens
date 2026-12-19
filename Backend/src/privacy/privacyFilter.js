/**
 * Escapes regex metacharacters in a user-provided privacy term.
 * @param {string} term
 */
function escapeRegExp(term) {
  return String(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a safe case-insensitive matcher for a redacted term.
 * Uses word boundaries when the term begins/ends with word characters.
 * @param {string} term
 */
export function buildTermRegex(term) {
  const cleaned = String(term || '').trim();
  if (!cleaned) return null;
  const escaped = escapeRegExp(cleaned);
  const startBoundary = /^\w/.test(cleaned) ? '\\b' : '';
  const endBoundary = /\w$/.test(cleaned) ? '\\b' : '';
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, 'gi');
}

/**
 * Redacts custom privacy terms from a text string.
 */
export function redactTerms(text, privacyTerms = []) {
  let result = String(text ?? '');
  let redactionCount = 0;

  for (const rawTerm of privacyTerms) {
    const regex = buildTermRegex(rawTerm);
    if (!regex) continue;
    result = result.replace(regex, () => {
      redactionCount += 1;
      return '[REDACTED]';
    });
  }

  return { text: result, redactionCount };
}

/**
 * Checks if text contains any of the configured private terms.
 */
export function containsPrivacyTerm(text, privacyTerms = []) {
  const content = String(text ?? '');
  for (const rawTerm of privacyTerms) {
    const regex = buildTermRegex(rawTerm);
    if (regex && regex.test(content)) return true;
  }
  return false;
}

/**
 * Dual-layer pre-prompt privacy filter.
 * Strictly strips items marked isPrivate and redacts custom terms before generating shareable stories.
 */
export function filterForSharing({ evidence = [], insights = [], privacyTerms = [] }) {
  const cleanTerms = privacyTerms.map((t) => String(t).trim()).filter((t) => t.length >= 2);
  const privateEvidenceIds = new Set();
  const privateItems = [];
  const publicEvidence = [];
  let termRedactions = 0;

  for (const item of evidence) {
    if (item.isPrivate) {
      privateEvidenceIds.add(item.id);
      privateItems.push(item);
      continue;
    }

    const { text: redactedText, redactionCount } = redactTerms(item.text, cleanTerms);
    termRedactions += redactionCount;
    publicEvidence.push({
      ...item,
      text: redactedText,
    });
  }

  const excludedInsights = [];
  const shareableInsights = [];

  for (const insight of insights) {
    if (insight.status === 'dismissed') {
      excludedInsights.push({ id: insight.id, title: insight.title, reason: 'dismissed' });
      continue;
    }

    const ids = Array.isArray(insight.evidenceIds) ? insight.evidenceIds : [];
    const privateRefCount = ids.filter((id) => privateEvidenceIds.has(id)).length;
    const onlyPrivateRefs = ids.length > 0 && privateRefCount === ids.length;
    const mentionsPrivateTerm =
      containsPrivacyTerm(insight.title, cleanTerms) ||
      containsPrivacyTerm(insight.claim, cleanTerms);

    if (onlyPrivateRefs) {
      excludedInsights.push({ id: insight.id, title: insight.title, reason: 'private_evidence_only' });
      continue;
    }

    if (mentionsPrivateTerm) {
      shareableInsights.push({
        ...insight,
        title: redactTerms(insight.title, cleanTerms).text,
        claim: redactTerms(insight.claim, cleanTerms).text,
        whyItMatters: redactTerms(insight.whyItMatters, cleanTerms).text,
        honestyNote: redactTerms(insight.honestyNote, cleanTerms).text,
        evidenceIds: ids.filter((id) => !privateEvidenceIds.has(id)),
      });
      continue;
    }

    shareableInsights.push({
      ...insight,
      evidenceIds: ids.filter((id) => !privateEvidenceIds.has(id)),
    });
  }

  return {
    publicEvidence,
    privateItems,
    privateEvidenceIds,
    shareableInsights,
    excludedInsights,
    termRedactions,
    cleanTerms,
  };
}
