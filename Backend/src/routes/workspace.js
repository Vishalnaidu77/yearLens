import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { assertWorkspaceAccess, requireAuth } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { assignEvidenceIds, parseSource } from '../parsers/index.js';
import { PERSONAL_YEAR_SAMPLE } from '../sampleData/personalYear.js';
import { TEAM_YEAR_SAMPLE } from '../sampleData/teamYear.js';
import {
  CreateWorkspaceSchema,
  LoadSampleSchema,
  PasteIngestSchema,
  PrivacyTermsSchema,
  TogglePrivacySchema,
} from '../schemas/api.js';
import { workspaceStore } from '../store/workspaceStore.js';

export function createWorkspaceRouter(store = workspaceStore) {
  const router = Router();

  // List workspaces owned by the signed-in user
  router.get('/mine', requireAuth, (req, res) => {
    res.json({ workspaces: store.listByOwner(req.user.id) });
  });

  // Create a new reflection workspace (associated with req.user if signed in)
  router.post('/', (req, res) => {
    const body = CreateWorkspaceSchema.parse(req.body || {});
    const ws = store.create({ ...body, ownerId: req.user?.id || null });
    res.status(201).json(store.serialize(ws));
  });

  // Fetch workspace snapshot
  router.get('/:id', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    res.json(store.serialize(ws));
  });

  // Load curated Personal or Team multi-source sample year
  router.post('/:id/sample', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { dataset } = LoadSampleSchema.parse(req.body || {});
    const sample = dataset === 'team' ? TEAM_YEAR_SAMPLE : PERSONAL_YEAR_SAMPLE;

    ws.mode = sample.mode;
    ws.title = sample.title;
    ws.year = sample.year;
    ws.sources = [];
    ws.evidence = [];
    ws.privacyTerms = [...sample.privacyTerms];
    ws.analysis = null;
    ws.analysisHash = null;
    ws.revisions = [];
    ws.chatHistory = [];
    ws.plan = null;
    ws.planStale = false;
    ws.story = null;
    ws.storyVerification = null;
    ws.storyStale = false;

    for (const src of sample.sources) {
      const sourceId = `src_${randomUUID().slice(0, 8)}`;
      const parsed = parseSource({
        name: src.name,
        content: src.content,
        sourceType: src.sourceType,
        defaultYear: sample.year,
        isPrivate: src.isPrivate,
      });
      const { accepted } = assignEvidenceIds(parsed, ws.evidence, sourceId);
      ws.evidence.push(...accepted);
      ws.sources.push({
        id: sourceId,
        name: src.name,
        sourceType: src.sourceType,
        itemCount: accepted.length,
        privateCount: accepted.filter((e) => e.isPrivate).length,
        isPrivate: Boolean(src.isPrivate),
        isSample: true,
        addedAt: new Date().toISOString(),
      });
    }

    store.touch(ws);
    res.json(store.serialize(ws));
  });

  // Upload files (.md, .txt, .csv, .ics, .json) or ingest pasted text
  router.post('/:id/ingest', uploadMiddleware.array('files', 10), (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const files = Array.isArray(req.files) ? req.files : [];
    const results = [];

    if (files.length > 0) {
      const markAllPrivate = String(req.body?.isPrivate || '').toLowerCase() === 'true';
      for (const file of files) {
        const content = file.buffer.toString('utf8');
        const sourceId = `src_${randomUUID().slice(0, 8)}`;
        const parsed = parseSource({
          name: file.originalname,
          content,
          defaultYear: ws.year,
          isPrivate: markAllPrivate,
        });
        const { accepted, duplicatesSkipped } = assignEvidenceIds(parsed, ws.evidence, sourceId);
        ws.evidence.push(...accepted);
        const srcMeta = {
          id: sourceId,
          name: file.originalname.slice(0, 120),
          sourceType: accepted[0]?.sourceType || 'journal',
          itemCount: accepted.length,
          privateCount: accepted.filter((e) => e.isPrivate).length,
          isPrivate: markAllPrivate,
          isSample: false,
          addedAt: new Date().toISOString(),
        };
        ws.sources.push(srcMeta);
        results.push({ source: srcMeta, added: accepted.length, duplicatesSkipped });
      }
    } else {
      const body = PasteIngestSchema.parse(req.body || {});
      const sourceId = `src_${randomUUID().slice(0, 8)}`;
      const parsed = parseSource({
        name: body.title,
        content: body.content,
        sourceType: body.sourceType,
        defaultYear: ws.year,
        isPrivate: body.isPrivate,
      });
      const { accepted, duplicatesSkipped } = assignEvidenceIds(parsed, ws.evidence, sourceId);
      ws.evidence.push(...accepted);
      const srcMeta = {
        id: sourceId,
        name: body.title,
        sourceType: body.sourceType,
        itemCount: accepted.length,
        privateCount: accepted.filter((e) => e.isPrivate).length,
        isPrivate: body.isPrivate,
        isSample: false,
        addedAt: new Date().toISOString(),
      };
      ws.sources.push(srcMeta);
      results.push({ source: srcMeta, added: accepted.length, duplicatesSkipped });
    }

    if (ws.story) ws.storyStale = true;
    store.touch(ws);
    res.status(201).json({ ingested: results, workspace: store.serialize(ws) });
  });

  // Toggle privacy on a single evidence item
  router.patch('/:id/evidence/:evId', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { isPrivate } = TogglePrivacySchema.parse(req.body || {});
    const item = ws.evidence.find((e) => e.id === req.params.evId);
    if (!item) {
      const err = new Error(`Evidence item "${req.params.evId}" not found.`);
      err.status = 404;
      throw err;
    }
    item.isPrivate = isPrivate;

    // Keep source private counts synced
    const src = ws.sources.find((s) => s.id === item.sourceId);
    if (src) {
      src.privateCount = ws.evidence.filter((e) => e.sourceId === src.id && e.isPrivate).length;
    }
    if (ws.story) ws.storyStale = true;
    store.touch(ws);
    res.json(store.serialize(ws));
  });

  // Update custom redacted privacy terms
  router.patch('/:id/privacy-terms', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { terms } = PrivacyTermsSchema.parse(req.body || {});
    ws.privacyTerms = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))];
    if (ws.story) ws.storyStale = true;
    store.touch(ws);
    res.json(store.serialize(ws));
  });

  // Remove a source and its evidence items
  router.delete('/:id/sources/:sourceId', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const exists = ws.sources.some((s) => s.id === req.params.sourceId);
    if (!exists) {
      const err = new Error(`Source "${req.params.sourceId}" not found.`);
      err.status = 404;
      throw err;
    }
    ws.sources = ws.sources.filter((s) => s.id !== req.params.sourceId);
    ws.evidence = ws.evidence.filter((e) => e.sourceId !== req.params.sourceId);
    if (ws.story) ws.storyStale = true;
    store.touch(ws);
    res.json(store.serialize(ws));
  });

  return router;
}
