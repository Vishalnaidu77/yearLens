import { describe, expect, it } from 'vitest';
import { validateAnalysisCitations } from '../ai/citationValidator.js';

describe('Citation validator & thin-evidence honesty', () => {
  it('strips hallucinated evidence IDs, downgrades unsupported insights, and marks empty months as none', () => {
    const evidence = [
      { id: 'ev_001', month: '2025-02', text: 'Great prototype streak' },
      { id: 'ev_002', month: '2025-02', text: 'Zero meetings Tuesday' },
      { id: 'ev_003', month: '2025-05', text: 'Shipped v1' },
    ];

    const result = validateAnalysisCitations(
      {
        headline: 'Test headline',
        executiveSummary: 'Summary',
        honestyStatement: 'Sparse year logs',
        monthlyPulse: [
          { month: '2025-02', label: 'Feb', energyScore: 4, dataCoverage: 'partial', summary: 'Strong', evidenceIds: ['ev_001', 'ev_999'] },
          { month: '2025-08', label: 'Aug', energyScore: -2, dataCoverage: 'partial', summary: 'Hallucinated', evidenceIds: ['ev_999'] },
        ],
        insights: [
          {
            category: 'pattern',
            title: 'Unsupported claim',
            claim: 'Hallucinated IDs only',
            whyItMatters: 'Test',
            honestyNote: '',
            confidence: 'strong',
            evidenceIds: ['ev_888'],
          },
          {
            category: 'turning_point',
            title: 'Single-source claim',
            claim: 'One real ID',
            whyItMatters: 'Test',
            honestyNote: 'Looks interesting',
            confidence: 'strong',
            evidenceIds: ['ev_003'],
          },
          {
            category: 'pattern',
            title: 'Multi-source claim',
            claim: 'Two real IDs',
            whyItMatters: 'Test',
            honestyNote: 'Clear cluster',
            confidence: 'strong',
            evidenceIds: ['ev_001', 'ev_002', 'ev_777'],
          },
        ],
        evidenceGaps: [],
        suggestedQuestions: [],
      },
      evidence,
      2025
    );

    expect(result.droppedCitationsCount).toBe(2); // ev_888 + ev_777 (insights)
    expect(result.insights[0].evidenceIds).toEqual([]);
    expect(result.insights[0].confidence).toBe('thin');

    expect(result.insights[1].confidence).toBe('moderate');
    expect(result.insights[2].evidenceIds).toEqual(['ev_001', 'ev_002']);
    expect(result.insights[2].confidence).toBe('strong');

    const aug = result.monthlyPulse.find((m) => m.month === '2025-08');
    expect(aug.energyScore).toBeNull();
    expect(aug.dataCoverage).toBe('none');
    expect(result.evidenceGaps.length).toBeGreaterThan(0);
  });
});
