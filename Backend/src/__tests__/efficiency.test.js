import { describe, expect, it } from 'vitest';
import { chunkEvidenceByBudget, selectRelevantEvidence } from '../ai/contextBudget.js';
import { WorkspaceStore } from '../store/workspaceStore.js';
import { mapWithConcurrency } from '../utils/concurrency.js';

describe('Efficiency & resource bounds', () => {
  it('evicts oldest workspaces when maxWorkspaces capacity is reached', () => {
    const store = new WorkspaceStore({ maxWorkspaces: 3, ttlMs: 60_000 });
    const w1 = store.create({ title: 'First' });
    const w2 = store.create({ title: 'Second' });
    const w3 = store.create({ title: 'Third' });

    // Touch w1 so w2 becomes the least-recently-used entry
    expect(store.get(w1.id)?.id).toBe(w1.id);

    const w4 = store.create({ title: 'Fourth' });
    expect(store.get(w2.id)).toBeNull();
    expect(store.get(w1.id)).not.toBeNull();
    expect(store.get(w3.id)).not.toBeNull();
    expect(store.get(w4.id)).not.toBeNull();
  });

  it('expires idle workspaces past TTL and caches SHA-256 hash until touch()', () => {
    const store = new WorkspaceStore({ maxWorkspaces: 10, ttlMs: 1_000 });
    const ws = store.create({ title: 'Cached' });
    ws.evidence.push({ id: 'ev_001', fingerprint: 'abc', isPrivate: false, text: 'Note' });

    const h1 = store.computeEvidenceHash(ws);
    const h2 = store.computeEvidenceHash(ws);
    expect(h1).toBe(h2);

    ws.evidence[0].isPrivate = true;
    store.touch(ws);
    const h3 = store.computeEvidenceHash(ws);
    expect(h3).not.toBe(h1);

    ws.lastAccessMs = Date.now() - 5_000;
    expect(store.get(ws.id)).toBeNull();
  });

  it('runs async tasks with bounded concurrency while preserving output order', async () => {
    let active = 0;
    let maxActive = 0;

    const results = await mapWithConcurrency([10, 20, 30, 40, 50], 2, async (n) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 10));
      active -= 1;
      return n * 2;
    });

    expect(results).toEqual([20, 40, 60, 80, 100]);
    expect(maxActive).toBeLessThanOrEqual(2);
  });

  it('chunks large evidence sets within token budget and selects top relevant items', () => {
    const items = Array.from({ length: 80 }, (_, idx) => ({
      id: `ev_${String(idx + 1).padStart(3, '0')}`,
      month: `2025-${String((idx % 12) + 1).padStart(2, '0')}`,
      sourceName: 'journal.md',
      sourceType: 'journal',
      tags: idx === 50 ? ['launch'] : [],
      text: idx === 50 ? 'Atlas launch crunch exhausted everyone late at night' : `Routine day entry number ${idx} with steady focus work.`,
    }));

    const chunks = chunkEvidenceByBudget(items, 200);
    expect(chunks.length).toBeGreaterThan(2);

    const top = selectRelevantEvidence('Atlas launch crunch', items, 5);
    expect(top).toHaveLength(5);
    expect(top[0].id).toBe('ev_051');
  });
});
