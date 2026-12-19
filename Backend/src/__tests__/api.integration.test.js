import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAuthToken } from '../middleware/auth.js';
import { WorkspaceStore } from '../store/workspaceStore.js';

const testToken = signAuthToken({ id: 'usr_test1', email: 'maya@example.com', name: 'Maya', role: 'user' });
const AUTH = `Bearer ${testToken}`;

/**
 * Creates a deterministic mock LangChain chat model so full end-to-end API tests
 * run fast without hitting OpenRouter or requiring an API key.
 */
function makeMockModelProvider({ leakPrivateInStory = false } = {}) {
  return (kind) => ({
    async invoke() {
      if (kind === 'analyze') {
        return {
          content: JSON.stringify({
            headline: 'Choosing Margin Over Crunch',
            executiveSummary: 'A year defined by a tough March crunch and an energizing May launch.',
            honestyStatement: 'August has zero recorded entries, so midsummer momentum cannot be scored honestly.',
            monthlyPulse: [
              { month: '2025-03', label: 'Mar', energyScore: -3, dataCoverage: 'partial', summary: 'Crunch month', evidenceIds: ['ev_003'] },
              { month: '2025-05', label: 'May', energyScore: 4, dataCoverage: 'partial', summary: 'v1 launch', evidenceIds: ['ev_006'] },
            ],
            insights: [
              {
                category: 'pattern',
                title: 'Meetings drained creative energy',
                claim: 'March crunch overlapped with late-night takeout and back-to-back syncs.',
                whyItMatters: 'Clear early warning sign.',
                honestyNote: 'Grounded across journal and calendar entries.',
                confidence: 'strong',
                evidenceIds: ['ev_003', 'ev_999'],
              },
              {
                category: 'turning_point',
                title: 'Saying no restored momentum',
                claim: 'Turning down the retainer preceded the May v1 launch streak.',
                whyItMatters: 'Protecting scope unlocked shipping.',
                honestyNote: 'Two aligned records support this shift.',
                confidence: 'strong',
                evidenceIds: ['ev_005', 'ev_006'],
              },
            ],
            evidenceGaps: [
              { area: 'August silence', explanation: 'No entries exist in August.', missingMonths: ['2025-08'], suggestedInput: 'Add August notes.' },
            ],
            suggestedQuestions: ['Which months drained me most, and why?'],
          }),
        };
      }
      if (kind === 'challenge') {
        return {
          content: JSON.stringify({
            updatedStatus: 'reshaped',
            assistantResponse: 'Good context — March was also shaped by an unexpected scope doubling.',
            revisedTitle: 'Unscoped commitments — not meetings alone — drained March',
            revisedClaim: 'Updated with your context: scope expansion drove March fatigue.',
            revisedHonestyNote: 'Combines original March logs with your clarification.',
            revisedConfidence: 'moderate',
            evidenceIds: ['ev_003'],
            whatChanged: 'Reframed cause from meetings alone to unscoped work.',
          }),
        };
      }
      if (kind === 'chat') {
        return {
          content: JSON.stringify({
            answer: 'March was your most draining month based on [ev_003].',
            evidenceIds: ['ev_003'],
            confidence: 'moderate',
            thinEvidenceNote: '',
            followUpSuggestions: ['How did May compare?'],
          }),
        };
      }
      if (kind === 'plan') {
        return {
          content: JSON.stringify({
            planTitle: '2026: Protect Focus & Honest Scope',
            realityCheck: 'Two small guardrails beat five ambitious goals.',
            themes: [
              {
                title: 'Guard Deep Work',
                intent: 'Keep mornings meeting-free.',
                linkedInsightIds: ['ins_001'],
                actions: [
                  {
                    title: 'Block Tue/Thu mornings',
                    rationale: 'Best creative streak happened with clear mornings.',
                    linkedInsightIds: ['ins_001'],
                    cadence: 'Weekly',
                    effort: 'light',
                    successSignal: 'At least 2 protected blocks per week',
                  },
                ],
              },
            ],
            guardrails: [
              { type: 'stop', statement: 'Do not accept overlapping urgent retainers.', reason: 'Caused March burnout.', linkedInsightIds: ['ins_001'] },
            ],
          }),
        };
      }
      // story
      return {
        content: JSON.stringify({
          title: '2025: A Year of Honest Boundaries',
          subtitle: 'Building calmly, learning openly',
          opening: leakPrivateInStory
            ? 'After meeting Dr. Patel, I reflected on my year.'
            : 'This year taught me the power of protected mornings and honest scope.',
          sections: [
            { heading: 'Shipping v1', body: 'Launching to 420 early users was a bright highlight.', highlightStat: '420 early users' },
          ],
          memorableMoments: ['May public launch'],
          lookingAhead: 'Carrying forward calmer habits.',
          closingLine: 'Here is to a grounded year ahead.',
        }),
      };
    },
    async *stream() {
      yield { content: 'March drained you most ' };
      yield { content: 'according to [ev_003].' };
    },
  });
}

describe('YearLens API end-to-end integration', () => {
  it('blocks unauthenticated access to all workspace and AI endpoints with 401', async () => {
    const store = new WorkspaceStore();
    const app = createApp({ store, modelProvider: makeMockModelProvider() });

    await request(app).get('/api/health').expect(200);

    const checks = [
      request(app).post('/api/workspaces').send({ mode: 'personal' }),
      request(app).get('/api/workspaces/mine'),
      request(app).get('/api/workspaces/ws_any'),
      request(app).post('/api/workspaces/ws_any/sample').send({ dataset: 'personal' }),
      request(app).post('/api/workspaces/ws_any/ingest').send({ title: 'x', content: 'y' }),
      request(app).post('/api/workspaces/ws_any/analyze').send({}),
      request(app).post('/api/workspaces/ws_any/chat').send({ question: 'hi' }),
      request(app).post('/api/workspaces/ws_any/plan').send({}),
      request(app).post('/api/workspaces/ws_any/story').send({}),
      request(app).get('/api/workspaces/ws_any/story/export?format=md'),
    ];
    for (const reqPromise of checks) {
      const res = await reqPromise.expect(401);
      expect(res.body.code).toBe('AUTH_REQUIRED');
    }
  });

  it('runs the full connected 5-stage workflow with mocked LangChain provider', async () => {
    const store = new WorkspaceStore();
    const app = createApp({ store, modelProvider: makeMockModelProvider() });

    const health = await request(app).get('/api/health').expect(200);
    expect(health.body.status).toBe('ok');

    // 1. Create workspace & load personal sample
    const created = await request(app).post('/api/workspaces').set('Authorization', AUTH).send({ mode: 'personal' }).expect(201);
    const wsId = created.body.id;

    const sampled = await request(app).post(`/api/workspaces/${wsId}/sample`).set('Authorization', AUTH).send({ dataset: 'personal' }).expect(200);
    expect(sampled.body.stats.evidenceCount).toBeGreaterThan(15);
    expect(sampled.body.stats.privateCount).toBeGreaterThan(0);

    // Reject disallowed file upload extension
    await request(app)
      .post(`/api/workspaces/${wsId}/ingest`)
      .set('Authorization', AUTH)
      .attach('files', Buffer.from('binary'), 'malware.exe')
      .expect(400);

    // 2. Analyze + verify caching & citation stripping
    const firstAnalyze = await request(app).post(`/api/workspaces/${wsId}/analyze`).set('Authorization', AUTH).send({}).expect(200);
    expect(firstAnalyze.body.cached).toBe(false);
    expect(firstAnalyze.body.analysis.droppedCitationsCount).toBe(1);
    const aug = firstAnalyze.body.analysis.monthlyPulse.find((m) => m.month === '2025-08');
    expect(aug.dataCoverage).toBe('none');
    expect(aug.energyScore).toBeNull();

    const cachedAnalyze = await request(app).post(`/api/workspaces/${wsId}/analyze`).set('Authorization', AUTH).send({}).expect(200);
    expect(cachedAnalyze.body.cached).toBe(true);

    // 3. Generate Plan & Story
    const planRes = await request(app).post(`/api/workspaces/${wsId}/plan`).set('Authorization', AUTH).send({ style: 'lighter' }).expect(200);
    expect(planRes.body.plan.themes).toHaveLength(1);

    const storyRes = await request(app).post(`/api/workspaces/${wsId}/story`).set('Authorization', AUTH).send({ tone: 'public' }).expect(200);
    expect(storyRes.body.verification.verified).toBe(true);

    // Safe HTML export includes CSP meta header
    const htmlExport = await request(app).get(`/api/workspaces/${wsId}/story/export?format=html`).set('Authorization', AUTH).expect(200);
    expect(htmlExport.text).toContain("Content-Security-Policy");

    // 4. Challenge insight -> marks plan & story stale + appends revision log
    const chalRes = await request(app)
      .post(`/api/workspaces/${wsId}/insights/ins_001/challenge`)
      .set('Authorization', AUTH)
      .send({ challenge: 'Scope expansion was the real trigger in March.' })
      .expect(200);
    expect(chalRes.body.insight.status).toBe('reshaped');
    expect(chalRes.body.workspace.revisions).toHaveLength(1);
    expect(chalRes.body.workspace.planStale).toBe(true);
    expect(chalRes.body.workspace.storyStale).toBe(true);

    // 5. Chat JSON & SSE streaming
    const chatRes = await request(app)
      .post(`/api/workspaces/${wsId}/chat`)
      .set('Authorization', AUTH)
      .send({ question: 'Which month drained me most?', stream: false })
      .expect(200);
    expect(chatRes.body.assistantMessage.evidenceIds).toContain('ev_003');

    const streamRes = await request(app)
      .post(`/api/workspaces/${wsId}/chat`)
      .set('Authorization', AUTH)
      .send({ question: 'Quick summary?', stream: true })
      .expect(200);
    expect(streamRes.text).toContain('event: token');
    expect(streamRes.text).toContain('event: done');
  });

  it('blocks story export when post-generation privacy verifier detects a leak', async () => {
    const store = new WorkspaceStore();
    const app = createApp({ store, modelProvider: makeMockModelProvider({ leakPrivateInStory: true }) });

    const created = await request(app).post('/api/workspaces').set('Authorization', AUTH).send({ mode: 'personal' }).expect(201);
    const wsId = created.body.id;
    await request(app).post(`/api/workspaces/${wsId}/sample`).set('Authorization', AUTH).send({ dataset: 'personal' }).expect(200);

    const storyRes = await request(app).post(`/api/workspaces/${wsId}/story`).set('Authorization', AUTH).send({ tone: 'public' }).expect(200);
    expect(storyRes.body.verification.verified).toBe(false);

    await request(app).get(`/api/workspaces/${wsId}/story/export?format=html`).set('Authorization', AUTH).expect(409);
  });

  it('allows CORS preflight OPTIONS requests from the deployed Vercel origin', async () => {
    const store = new WorkspaceStore();
    const app = createApp({ store, modelProvider: makeMockModelProvider() });

    const preflight = await request(app)
      .options('/api/workspaces')
      .set('Origin', 'https://yearlens.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204);

    expect(preflight.headers['access-control-allow-origin']).toBe('https://yearlens.vercel.app');
  });

  it('returns 404 WORKSPACE_NOT_FOUND for an unknown workspace ID', async () => {
    const store = new WorkspaceStore();
    const app = createApp({ store, modelProvider: makeMockModelProvider() });

    const res = await request(app).get('/api/workspaces/ws_missing123').set('Authorization', AUTH).expect(404);
    expect(res.body.code).toBe('WORKSPACE_NOT_FOUND');
  });
});
