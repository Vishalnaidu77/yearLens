import { monthLabel } from '../utils/textUtils.js';

/**
 * Computes deterministic monthly coverage counts from evidence items.
 * Ensures the UI honestly marks months with missing/thin evidence.
 */
export function computeMonthlyCoverage(evidence = []) {
  const counts = new Map();
  for (const item of evidence) {
    if (!item.month) continue;
    counts.set(item.month, (counts.get(item.month) || 0) + 1);
  }
  return counts;
}

/**
 * Builds a complete 12-month coverage baseline for the workspace year.
 */
export function buildYearMonths(year) {
  const months = [];
  for (let m = 1; m <= 12; m += 1) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    months.push({ month: key, label: monthLabel(key) });
  }
  return months;
}

/**
 * Validates all evidenceIds returned by the LLM against the actual corpus.
 * Hallucinated IDs are stripped, and unsupported insights are automatically downgraded to "thin".
 */
export function validateAnalysisCitations(analysis, evidence = [], year = 2025) {
  const validIds = new Set(evidence.map((e) => e.id));
  const coverage = computeMonthlyCoverage(evidence);
  const droppedCitations = [];

  const insights = (analysis.insights || []).map((raw, idx) => {
    const rawIds = Array.isArray(raw.evidenceIds) ? raw.evidenceIds : [];
    const uniqueValid = [];
    for (const id of rawIds) {
      const normalized = String(id).trim();
      if (validIds.has(normalized)) {
        if (!uniqueValid.includes(normalized)) uniqueValid.push(normalized);
      } else if (normalized) {
        droppedCitations.push(normalized);
      }
    }

    let confidence = raw.confidence || 'thin';
    let honestyNote = raw.honestyNote || '';

    if (uniqueValid.length === 0) {
      confidence = 'thin';
      const note = 'No verified source excerpts matched this insight — treat as a tentative prompt rather than a confirmed pattern.';
      honestyNote = honestyNote ? `${honestyNote} (${note})` : note;
    } else if (uniqueValid.length === 1 && confidence === 'strong') {
      confidence = 'moderate';
      if (!honestyNote.toLowerCase().includes('single')) {
        honestyNote = `${honestyNote ? `${honestyNote} ` : ''}Grounded in a single source excerpt, so confidence was capped at moderate.`.trim();
      }
    }

    return {
      id: raw.id && /^ins_\d+$/.test(raw.id) ? raw.id : `ins_${String(idx + 1).padStart(3, '0')}`,
      category: raw.category,
      title: raw.title,
      claim: raw.claim,
      whyItMatters: raw.whyItMatters,
      honestyNote: honestyNote || 'Evidence reviewed against your uploaded entries.',
      confidence,
      evidenceIds: uniqueValid,
      timeframe: raw.timeframe || 'Across the year',
      status: 'active',
      revisionCount: 0,
    };
  });

  // Ensure monthly pulse always covers all 12 months accurately without fabricating missing data
  const llmPulseByMonth = new Map((analysis.monthlyPulse || []).map((p) => [p.month, p]));
  const inferredYear = inferPrimaryYear(evidence, year);
  const monthlyPulse = buildYearMonths(inferredYear).map(({ month, label }) => {
    const count = coverage.get(month) || 0;
    const fromLlm = llmPulseByMonth.get(month);
    const dataCoverage = count === 0 ? 'none' : count <= 2 ? 'thin' : count <= 5 ? 'partial' : 'rich';
    const validPulseIds = (fromLlm?.evidenceIds || []).filter((id) => validIds.has(id));

    if (count === 0) {
      return {
        month,
        label,
        energyScore: null,
        dataCoverage: 'none',
        evidenceCount: 0,
        summary: 'No entries recorded for this month — not scored to avoid guessing.',
        evidenceIds: [],
      };
    }

    return {
      month,
      label,
      energyScore: typeof fromLlm?.energyScore === 'number' ? Math.max(-5, Math.min(5, fromLlm.energyScore)) : null,
      dataCoverage,
      evidenceCount: count,
      summary: fromLlm?.summary || `${count} recorded ${count === 1 ? 'entry' : 'entries'} in ${label}.`,
      evidenceIds: validPulseIds,
    };
  });

  // Guarantee deterministic mention of completely empty months in evidenceGaps
  const emptyMonths = monthlyPulse.filter((p) => p.dataCoverage === 'none').map((p) => p.month);
  const evidenceGaps = [...(analysis.evidenceGaps || [])];
  if (emptyMonths.length > 0 && !evidenceGaps.some((g) => (g.missingMonths || []).length > 0)) {
    evidenceGaps.unshift({
      area: 'Unrecorded months',
      explanation: `No source entries were found for ${emptyMonths.map((m) => monthLabel(m)).join(', ')}. Any trend crossing those months should be viewed cautiously.`,
      missingMonths: emptyMonths,
      suggestedInput: 'Add journal notes, calendar exports, or project updates covering those months if you want fuller coverage.',
    });
  }

  return {
    headline: analysis.headline,
    executiveSummary: analysis.executiveSummary,
    honestyStatement: analysis.honestyStatement,
    year: inferredYear,
    monthlyPulse,
    insights,
    evidenceGaps,
    suggestedQuestions: analysis.suggestedQuestions?.length
      ? analysis.suggestedQuestions
      : [
          'Which months drained me most, and why?',
          'What turning point shifted the tone of my year?',
          'Where is the evidence thinnest in my notes?',
        ],
    droppedCitationsCount: droppedCitations.length,
    analyzedAt: new Date().toISOString(),
  };
}

/**
 * Validates citations on a Q&A answer or insight challenge response.
 */
export function filterValidCitations(ids = [], evidence = []) {
  const validIds = new Set(evidence.map((e) => e.id));
  const cleaned = [];
  for (const id of ids) {
    const trimmed = String(id).trim();
    if (validIds.has(trimmed) && !cleaned.includes(trimmed)) {
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

function inferPrimaryYear(evidence, fallbackYear) {
  const yearCounts = new Map();
  for (const item of evidence) {
    const m = String(item.month || '').match(/^(\d{4})-/);
    if (m) {
      const yr = Number(m[1]);
      yearCounts.set(yr, (yearCounts.get(yr) || 0) + 1);
    }
  }
  if (yearCounts.size === 0) return fallbackYear;
  return [...yearCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
