import { runStoryChain } from '../ai/chains/storyChain.js';
import { verifyStoryPrivacy } from '../privacy/leakVerifier.js';
import { filterForSharing } from '../privacy/privacyFilter.js';
import { escapeHtml } from '../utils/textUtils.js';

/**
 * Dual-layer privacy-enforced story generation:
 *   1. Deterministic pre-filter strips all isPrivate items & redacted terms BEFORE calling LangChain
 *   2. Deterministic post-verifier checks the generated story for any residual private leakage
 */
export async function generateWorkspaceStory({ store, workspace, tone = 'personal', includeTitle = '', model }) {
  if (workspace.evidence.length === 0) {
    const err = new Error('Add evidence or load a sample year before generating a story.');
    err.status = 400;
    throw err;
  }

  const filtered = filterForSharing({
    evidence: workspace.evidence,
    insights: workspace.analysis?.insights || [],
    privacyTerms: workspace.privacyTerms,
  });

  if (filtered.publicEvidence.length === 0) {
    const err = new Error('Every item is currently marked private. Unmark at least one non-private entry to build a shareable story.');
    err.status = 400;
    err.code = 'ALL_PRIVATE';
    throw err;
  }

  const story = await runStoryChain({
    publicEvidence: filtered.publicEvidence,
    shareableInsights: filtered.shareableInsights,
    tone,
    mode: workspace.mode,
    year: workspace.year,
    customTitle: includeTitle,
    model,
  });

  const verification = verifyStoryPrivacy({
    story,
    privateItems: filtered.privateItems,
    excludedInsights: filtered.excludedInsights,
    privacyTerms: filtered.cleanTerms,
    termRedactions: filtered.termRedactions,
  });

  workspace.story = story;
  workspace.storyVerification = {
    ...verification,
    // Owner-only audit summary (never embedded in exported files!)
    audit: {
      excludedEvidence: filtered.privateItems.map((e) => ({
        id: e.id,
        sourceName: e.sourceName,
        date: e.date || e.month || 'undated',
        preview: e.text.slice(0, 80),
      })),
      excludedInsights: filtered.excludedInsights,
      redactedTerms: filtered.cleanTerms,
    },
  };
  workspace.storyStale = false;
  store.touch(workspace);

  return { story: workspace.story, verification: workspace.storyVerification };
}

/**
 * Formats the verified shareable story as clean Markdown.
 */
export function renderStoryMarkdown(story) {
  const lines = [
    `# ${story.title}`,
    `_${story.subtitle}_`,
    '',
    story.opening,
    '',
  ];
  for (const sec of story.sections || []) {
    lines.push(`## ${sec.heading}`);
    if (sec.highlightStat) lines.push(`> **${sec.highlightStat}**`);
    lines.push(sec.body, '');
  }
  if ((story.memorableMoments || []).length > 0) {
    lines.push('## Memorable Moments');
    for (const m of story.memorableMoments) lines.push(`- ${m}`);
    lines.push('');
  }
  lines.push('## Looking Ahead', story.lookingAhead, '', `---`, `*${story.closingLine}*`);
  return lines.join('\n');
}

/**
 * Formats the verified shareable story as a safe, self-contained HTML document
 * with strict Content-Security-Policy and zero JavaScript.
 */
export function renderStoryHtml(story) {
  const sectionsHtml = (story.sections || [])
    .map(
      (sec) => `
      <section class="section">
        <h2>${escapeHtml(sec.heading)}</h2>
        ${sec.highlightStat ? `<p class="stat">${escapeHtml(sec.highlightStat)}</p>` : ''}
        <p>${escapeHtml(sec.body)}</p>
      </section>`
    )
    .join('\n');

  const momentsHtml = (story.memorableMoments || []).length
    ? `<section class="section">
        <h2>Memorable Moments</h2>
        <ul>${story.memorableMoments.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
       </section>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>${escapeHtml(story.title)}</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; background: #faf8f4; color: #1f2421; line-height: 1.7; margin: 0; padding: 3rem 1.25rem; }
    main { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #e4dfd6; border-radius: 16px; padding: 2.75rem; }
    .eyebrow { font-family: system-ui, sans-serif; font-size: 0.78rem; letter-spacing: 0.12em; text-transform: uppercase; color: #1e5245; font-weight: 700; }
    h1 { font-size: 2.35rem; line-height: 1.2; margin: 0.5rem 0; }
    .subtitle { color: #525b56; font-size: 1.15rem; margin: 0 0 1.75rem; font-style: italic; }
    h2 { font-size: 1.35rem; color: #1e5245; margin: 2rem 0 0.65rem; }
    .stat { display: inline-block; background: #eef4f1; color: #1e5245; font-family: system-ui, sans-serif; font-weight: 600; font-size: 0.9rem; padding: 0.35rem 0.75rem; border-radius: 999px; margin: 0 0 0.75rem; }
    ul { padding-left: 1.25rem; }
    li { margin-bottom: 0.45rem; }
    .closing { border-top: 1px solid #e4dfd6; margin-top: 2.25rem; padding-top: 1.25rem; font-style: italic; color: #525b56; }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">YearLens · Shareable Year in Review</p>
    <h1>${escapeHtml(story.title)}</h1>
    <p class="subtitle">${escapeHtml(story.subtitle)}</p>
    <p>${escapeHtml(story.opening)}</p>
    ${sectionsHtml}
    ${momentsHtml}
    <section class="section">
      <h2>Looking Ahead</h2>
      <p>${escapeHtml(story.lookingAhead)}</p>
    </section>
    <p class="closing">${escapeHtml(story.closingLine)}</p>
  </main>
</body>
</html>`;
}
