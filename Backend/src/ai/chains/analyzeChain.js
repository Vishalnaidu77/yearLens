import { config } from '../../config.js';
import { AnalysisOutputSchema } from '../../schemas/aiOutputs.js';
import { computeMonthlyCoverage, validateAnalysisCitations } from '../citationValidator.js';
import { chunkEvidenceByBudget, estimateTokens, serializeEvidenceCompact } from '../contextBudget.js';
import { createOpenRouterModel, withRetry } from '../openRouterClient.js';
import { ANALYZE_PROMPT, CHUNK_SUMMARY_PROMPT, SCHEMA_HINTS } from '../prompts.js';
import { extractMessageText, invokeStructured } from '../structuredRunner.js';

/**
 * Runs the LangChain map-reduce + synthesis analysis chain against OpenRouter.
 * Accepts an optional injected `model` for deterministic unit/integration testing.
 */
export async function runAnalyzeChain({ evidence, mode = 'personal', year = 2025, model: injectedModel }) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.2, maxTokens: 4096 });
  const serializedAll = serializeEvidenceCompact(evidence);
  const coverageMap = computeMonthlyCoverage(evidence);
  const monthCoverage =
    [...coverageMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, c]) => `${m}: ${c}`)
      .join(', ') || 'No dated entries';

  let evidenceBlock = serializedAll;

  // Map-reduce step when uploaded corpus exceeds the configured context budget
  if (estimateTokens(serializedAll) > config.maxContextTokens) {
    const chunks = chunkEvidenceByBudget(evidence, Math.max(2500, Math.floor(config.maxContextTokens * 0.45)));
    const summaries = [];
    for (const [idx, chunk] of chunks.entries()) {
      const promptMessages = await CHUNK_SUMMARY_PROMPT.formatMessages({
        mode,
        evidenceBlock: serializeEvidenceCompact(chunk),
      });
      const res = await withRetry(() => model.invoke(promptMessages), { retries: 2 });
      summaries.push(`--- Batch ${idx + 1} (${chunk.length} items) ---\n${extractMessageText(res)}`);
    }
    evidenceBlock = summaries.join('\n\n');
  }

  const messages = await ANALYZE_PROMPT.formatMessages({
    mode,
    year: String(year),
    monthCoverage,
    evidenceBlock,
  });

  const rawOutput = await invokeStructured({
    model,
    messages,
    schema: AnalysisOutputSchema,
    schemaHint: SCHEMA_HINTS.analysis,
  });

  return validateAnalysisCitations(rawOutput, evidence, year);
}
