import { StoryOutputSchema } from '../../schemas/aiOutputs.js';
import { serializeEvidenceCompact } from '../contextBudget.js';
import { createOpenRouterModel } from '../openRouterClient.js';
import { SCHEMA_HINTS, STORY_PROMPT } from '../prompts.js';
import { invokeStructured } from '../structuredRunner.js';

/**
 * Generates a privacy-safe Year-in-Review narrative strictly from pre-filtered public data.
 */
export async function runStoryChain({
  publicEvidence,
  shareableInsights,
  tone = 'personal',
  mode = 'personal',
  year = 2025,
  customTitle = '',
  model: injectedModel,
}) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.45, maxTokens: 2800 });

  const insightsBlock =
    shareableInsights
      .map((i) => `[${i.id}|${i.category}|${i.confidence}] ${i.title} — ${i.claim}`)
      .join('\n') || 'Summarize the non-private highlights honestly from the excerpts below.';

  const evidenceBlock = serializeEvidenceCompact(publicEvidence.slice(0, 60));

  const messages = await STORY_PROMPT.formatMessages({
    tone,
    mode,
    year: String(year),
    customTitle: customTitle || '(auto-generate a fitting title)',
    insightsBlock,
    evidenceBlock,
  });

  const story = await invokeStructured({
    model,
    messages,
    schema: StoryOutputSchema,
    schemaHint: SCHEMA_HINTS.story,
  });

  return {
    ...story,
    tone,
    generatedAt: new Date().toISOString(),
  };
}
