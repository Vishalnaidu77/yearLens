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

function compileGlobalTerms(privacyTerms = []) {
  const compiled = [];
  for (const rawTerm of privacyTerms) {
    const regex = buildTermRegex(rawTerm);
    if (regex) compiled.push(regex);
  }
  return compiled;
}

function redactWithCompiled(text, compiledRegexes) {
  let result = String(text ?? '');
  let redactionCount = 0;
  for (const regex of compiledRegexes) {
    regex.lastIndex = 0;
    result = result.replace(regex, () => {
      redactionCount += 1;
      return '[REDACTED]';
    });
  }
  return { text: result, redactionCount };
}

/**
 * Redacts custom privacy terms from a text string.
 */
export function redactTerms(text, privacyTerms = []) {
  return redactWithCompiled(text, compileGlobalTerms(privacyTerms));
}

/**
 * Checks if text contains any of the configured private terms.
 */
export function containsPrivacyTerm(text, privacyTerms = []) {
  const content = String(text ?? '');
  for (const regex of compileGlobalTerms(privacyTerms)) {
    regex.lastIndex = 0;
    if (regex.test(content)) return true;
  }
  return false;
}

/**
 * Dual-layer pre-prompt privacy filter with pre-compiled term regexes.
 * Strictly strips items marked isPrivate and redacts custom terms before generating shareable stories.
 */
export function filterForSharing({ evidence = [], insights = [], privacyTerms = [] }) {
  const cleanTerms = privacyTerms.map((t) => String(t).trim()).filter((t) => t.length >= 2);
  const compiledTerms = compileGlobalTerms(cleanTerms);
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

    const { text: redactedText, redactionCount } = redactWithCompiled(item.text, compiledTerms);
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
    const publicIds = [];
    let privateRefCount = 0;
    for (const id of ids) {
      if (privateEvidenceIds.has(id)) privateRefCount += 1;
      else publicIds.push(id);
    }

    if (ids.length > 0 && privateRefCount === ids.length) {
      excludedInsights.push({ id: insight.id, title: insight.title, reason: 'private_evidence_only' });
      continue;
    }

    const redactedTitle = redactWithCompiled(insight.title, compiledTerms);
    const redactedClaim = redactWithCompiled(insight.claim, compiledTerms);

    if (redactedTitle.redactionCount > 0 || redactedClaim.redactionCount > 0) {
      shareableInsights.push({
        ...insight,
        title: redactedTitle.text,
        claim: redactedClaim.text,
        whyItMatters: redactWithCompiled(insight.whyItMatters, compiledTerms).text,
        honestyNote: redactWithCompiled(insight.honestyNote, compiledTerms).text,
        evidenceIds: publicIds,
      });
      continue;
    }

    shareableInsights.push({
      ...insight,
      evidenceIds: publicIds,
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
