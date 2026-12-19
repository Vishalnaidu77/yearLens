import { ChallengeOutputSchema } from '../../schemas/aiOutputs.js';
import { filterValidCitations } from '../citationValidator.js';
import { selectRelevantEvidence, serializeEvidenceCompact } from '../contextBudget.js';
import { createOpenRouterModel } from '../openRouterClient.js';
import { CHALLENGE_PROMPT, SCHEMA_HINTS } from '../prompts.js';
import { invokeStructured } from '../structuredRunner.js';

/**
 * LangChain chain for challenging/reshaping a generated insight with user context.
 */
export async function runChallengeChain({ insight, challenge, preferredAction, evidence, model: injectedModel }) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.25, maxTokens: 1800 });

  // Always include directly cited items + keyword-relevant neighbors
  const citedSet = new Set(insight.evidenceIds || []);
  const directlyCited = evidence.filter((e) => citedSet.has(e.id));
  const neighbors = selectRelevantEvidence(`${insight.title} ${insight.claim} ${challenge}`, evidence, 30).filter(
    (e) => !citedSet.has(e.id)
  );
  const contextItems = [...directlyCited, ...neighbors.slice(0, 20)];

  const messages = await CHALLENGE_PROMPT.formatMessages({
    insightId: insight.id,
    category: insight.category,
    title: insight.title,
    claim: insight.claim,
    confidence: insight.confidence,
    citedIds: (insight.evidenceIds || []).join(', ') || 'none',
    challenge,
    preferredAction: preferredAction || 'Use your honest judgment',
    evidenceBlock: serializeEvidenceCompact(contextItems),
  });

  const output = await invokeStructured({
    model,
    messages,
    schema: ChallengeOutputSchema,
    schemaHint: SCHEMA_HINTS.challenge,
  });

  const validCitations = filterValidCitations(
    output.evidenceIds?.length ? output.evidenceIds : insight.evidenceIds,
    evidence
  );

  return {
    ...output,
    evidenceIds: validCitations,
  };
}
