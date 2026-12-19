import { describe, expect, it } from 'vitest';
import { verifyStoryPrivacy } from '../privacy/leakVerifier.js';
import { filterForSharing } from '../privacy/privacyFilter.js';

describe('Dual-layer privacy filter & leak verifier', () => {
  const evidence = [
    { id: 'ev_001', sourceName: 'journal.md', date: '2025-05-15', text: 'Shipped v1 launch to 420 early users!', isPrivate: false },
    { id: 'ev_002', sourceName: 'journal.md', date: '2025-04-04', text: 'Follow-up appointment with Dr. Patel regarding thyroid screening fatigue.', isPrivate: true },
    { id: 'ev_003', sourceName: 'expenses.csv', date: '2025-05-09', text: 'Negotiated final salary package adjustment $142k', isPrivate: false },
  ];

  const insights = [
    { id: 'ins_001', title: 'Shipping brought peak energy', claim: 'v1 launch energized Q2', evidenceIds: ['ev_001'], status: 'active' },
    { id: 'ins_002', title: 'Medical fatigue trend', claim: 'Doctor follow-ups clustered in April', evidenceIds: ['ev_002'], status: 'active' },
    { id: 'ins_003', title: 'Dismissed claim', claim: 'Not valid anymore', evidenceIds: ['ev_001'], status: 'dismissed' },
  ];

  it('strips private items, redacts custom terms, and excludes private-only & dismissed insights', () => {
    const filtered = filterForSharing({
      evidence,
      insights,
      privacyTerms: ['Dr. Patel', '$142k'],
    });

    expect(filtered.publicEvidence.map((e) => e.id)).toEqual(['ev_001', 'ev_003']);
    expect(filtered.publicEvidence[1].text).toContain('[REDACTED]');
    expect(filtered.publicEvidence[1].text).not.toContain('$142k');
    expect(filtered.shareableInsights.map((i) => i.id)).toEqual(['ins_001']);
    expect(filtered.excludedInsights.map((i) => i.id)).toEqual(['ins_002', 'ins_003']);
  });

  it('verifies clean story as safe', () => {
    const filtered = filterForSharing({ evidence, insights, privacyTerms: ['Dr. Patel', '$142k'] });
    const result = verifyStoryPrivacy({
      story: {
        title: '2025: Building What Matters',
        subtitle: 'A calm reflection',
        opening: 'This year brought meaningful creative momentum.',
        sections: [{ heading: 'Shipping v1', body: 'Launching to 420 early users felt energizing.', highlightStat: '420 users' }],
        memorableMoments: ['May public launch'],
        lookingAhead: 'Protect quiet mornings.',
        closingLine: 'Here is to steadier days.',
      },
      privateItems: filtered.privateItems,
      excludedInsights: filtered.excludedInsights,
      privacyTerms: filtered.cleanTerms,
    });
    expect(result.verified).toBe(true);
    expect(result.findings).toHaveLength(0);
    expect(result.excludedItemsCount).toBe(1);
    expect(result.excludedTermsCount).toBe(2);
  });

  it('flags residual redacted term or copied private snippet', () => {
    const filtered = filterForSharing({ evidence, insights, privacyTerms: ['Dr. Patel'] });
    const result = verifyStoryPrivacy({
      story: {
        title: 'Leaky Story',
        subtitle: 'Oops',
        opening: 'Met with Dr. Patel in April.',
        sections: [{ heading: 'Health', body: 'Follow-up appointment with Dr. Patel regarding thyroid screening fatigue.' }],
        memorableMoments: [],
        lookingAhead: 'Rest.',
        closingLine: 'Done.',
      },
      privateItems: filtered.privateItems,
      excludedInsights: filtered.excludedInsights,
      privacyTerms: filtered.cleanTerms,
    });
    expect(result.verified).toBe(false);
    expect(result.findings.some((f) => f.type === 'redacted_term')).toBe(true);
    expect(result.findings.some((f) => f.type === 'private_snippet')).toBe(true);
  });
});
